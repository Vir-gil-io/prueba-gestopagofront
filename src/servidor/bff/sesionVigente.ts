import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { esquemaLoginRespuesta, type LoginRespuesta } from '@/compartido/contrato/autenticacion';
import { responderError } from '@/servidor/seguridad/respuestas';
import { abrirSesion, COOKIE_SESION, opcionesCookie, sellarSesion, type DatosSesion } from '@/servidor/sesion/cookies';
import { llamarSpring, type ResultadoSpring } from './spring';

export type Acceso = 'PUBLICA' | 'SESION' | 'CLIENTE' | 'EJECUTIVO';

/** El JWT dura 15 min: se renueva si le quedan menos de 5. */
export const MARGEN_RENOVACION_MS = 5 * 60_000;

/** null = no tocar la cookie. */
export type CambioCookie = { valor: string; expira: number } | 'borrar' | null;

export interface SesionAtendida<T> {
  sesion: DatosSesion;
  resultado: ResultadoSpring<T>;
  cookie: CambioCookie;
}

/** Errores de Spring que significan "esta sesión ya no sirve": la cookie se borra. */
export function sesionTerminada(resultado: ResultadoSpring<unknown>): boolean {
  return !resultado.ok && (resultado.status === 401 || (resultado.status === 403 && resultado.error.tipo === 'USUARIO_INACTIVO'));
}

export function aplicarCookie(res: NextResponse, cookie: CambioCookie): NextResponse {
  if (cookie === 'borrar') {
    res.cookies.set(COOKIE_SESION, '', { ...opcionesCookie(0), maxAge: 0 });
  } else if (cookie) {
    res.cookies.set(COOKIE_SESION, cookie.valor, opcionesCookie(cookie.expira));
  }
  return res;
}

/** Sesión que se guarda después de un login o una renovación. */
export function sesionDesdeLogin(
  login: LoginRespuesta,
  base: Pick<DatosSesion, 'nombre' | 'totpActivo' | 'correoEnmascarado'>,
): DatosSesion {
  const ahora = Date.now();
  const maximo = Date.parse(login.sesion.expiraMaximo);
  return {
    jwt: login.token,
    jwtExpira: ahora + login.expiraEn * 1000,
    expiraMaximo: Number.isNaN(maximo) ? ahora + login.expiraEn * 1000 : maximo,
    rol: login.usuario.rol,
    nombre: base.nombre,
    correoEnmascarado: base.correoEnmascarado,
    totpActivo: base.totpActivo,
  };
}

function rechazoConCookieBorrada(status: number, resultado: ResultadoSpring<unknown>): NextResponse {
  const error = resultado.ok ? { tipo: 'NO_AUTENTICADO', mensaje: 'Ingresa para continuar.', errores: [] } : resultado.error;
  return aplicarCookie(responderError(status, error), 'borrar');
}

type Renovacion = { sesion: DatosSesion; cookie: CambioCookie } | NextResponse;

async function renovarSiHaceFalta(sesion: DatosSesion, idPeticion: string): Promise<Renovacion> {
  if (sesion.jwtExpira - Date.now() >= MARGEN_RENOVACION_MS) {
    return { sesion, cookie: null };
  }
  const renovacion = await llamarSpring('/auth/sesion/renovacion', {
    jwt: sesion.jwt,
    esquema: esquemaLoginRespuesta,
    idPeticion,
  });
  if (renovacion.ok) {
    const nueva = sesionDesdeLogin(renovacion.datos, sesion);
    return { sesion: nueva, cookie: { valor: await sellarSesion(nueva), expira: nueva.expiraMaximo } };
  }
  if (sesionTerminada(renovacion)) {
    return rechazoConCookieBorrada(renovacion.status, renovacion);
  }
  // Falla pasajera (Spring dormido o sin red): si el JWT aún sirve, se usa; si no, se informa sin borrar nada.
  if (sesion.jwtExpira > Date.now()) {
    return { sesion, cookie: null };
  }
  return responderError(renovacion.status, renovacion.error);
}

/**
 * Atiende una ruta del BFF que necesita sesión: valida la cookie y el rol, renueva el JWT si está por
 * vencer y ejecuta la acción. Devuelve un NextResponse cuando responde sin ejecutarla.
 */
export async function conSesion<T>(
  req: NextRequest,
  acceso: Exclude<Acceso, 'PUBLICA'>,
  idPeticion: string,
  accion: (sesion: DatosSesion) => Promise<ResultadoSpring<T>>,
): Promise<SesionAtendida<T> | NextResponse> {
  const valor = req.cookies.get(COOKIE_SESION)?.value;
  const sesion = await abrirSesion(valor);
  if (!sesion) {
    const respuesta = responderError(401, { tipo: 'NO_AUTENTICADO', mensaje: 'Ingresa para continuar.', errores: [] });
    return valor ? aplicarCookie(respuesta, 'borrar') : respuesta;
  }
  if (acceso !== 'SESION' && acceso !== sesion.rol) {
    return responderError(403, { tipo: 'ACCESO_DENEGADO', mensaje: 'No tienes acceso a esta sección.', errores: [] });
  }

  const renovada = await renovarSiHaceFalta(sesion, idPeticion);
  if (renovada instanceof NextResponse) {
    return renovada;
  }
  const resultado = await accion(renovada.sesion);
  return { sesion: renovada.sesion, resultado, cookie: sesionTerminada(resultado) ? 'borrar' : renovada.cookie };
}
