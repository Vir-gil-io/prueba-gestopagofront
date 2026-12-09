import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  esquemaDesafio,
  esquemaEnvioCodigo,
  esquemaLoginRespuesta,
  type LoginRespuesta,
  type RespuestaAcceso,
  type RespuestaInicio,
  type RespuestaLogin,
} from '@/compartido/contrato/autenticacion';
import { esquemaCliente } from '@/compartido/contrato/clientes';
import { esquemaPagina, esquemaSesion } from '@/compartido/contrato/comun';
import { enTitulo } from '@/compartido/formato/texto';
import { destinoPorRol, responderError } from '@/servidor/seguridad/respuestas';
import {
  abrirDesafio,
  abrirDispositivo,
  abrirSesion,
  COOKIE_DESAFIO,
  COOKIE_DISPOSITIVO,
  COOKIE_SESION,
  opcionesCookie,
  sellarDesafio,
  sellarDispositivo,
  sellarSesion,
  type DatosDesafio,
} from '@/servidor/sesion/cookies';
import { describirDispositivo } from './dispositivo';
import { leerCuerpo, nuevoIdPeticion, responderDatos, responderFallo, revisarPeticion } from './peticion';
import { aplicarCookie, conSesion, sesionDesdeLogin } from './sesionVigente';
import { llamarSpring } from './spring';

export type { RespuestaAcceso, RespuestaInicio, RespuestaLogin };

const DESAFIO_VENCIDO = {
  tipo: 'DESAFIO_INVALIDO',
  mensaje: 'Tu verificación venció. Vuelve a ingresar tu correo y contraseña.',
  errores: [],
};

/** Errores de Spring que dejan inservible el desafío. */
const DESAFIO_TERMINADO = new Set(['DESAFIO_INVALIDO', 'DESAFIO_BLOQUEADO']);

function borrarCookie(res: NextResponse, nombre: string): NextResponse {
  res.cookies.set(nombre, '', { ...opcionesCookie(0), maxAge: 0 });
  return res;
}

function borrarDesafio(res: NextResponse): NextResponse {
  return borrarCookie(res, COOKIE_DESAFIO);
}

function texto(valor: unknown): string | undefined {
  return typeof valor === 'string' ? valor : undefined;
}

/** Igual que Spring (NormalizadorTexto.correo): sin espacios sobrantes y en minúsculas. */
function normalizarCorreo(valor: string | undefined): string | undefined {
  return valor?.trim().replace(/\s+/g, ' ').toLowerCase();
}

/** "Juan Perez" para un cliente; la parte local del correo para un ejecutivo o si la consulta falla. */
async function nombreVisible(login: LoginRespuesta, idPeticion: string): Promise<string> {
  const respaldo = login.usuario.correo.split('@')[0] ?? login.usuario.correo;
  if (login.usuario.rol !== 'CLIENTE') {
    return respaldo;
  }
  const consulta = await llamarSpring('/clientes/consulta', {
    cuerpo: {},
    jwt: login.token,
    esquema: esquemaPagina(esquemaCliente),
    idPeticion,
  });
  const cliente = consulta.ok ? consulta.datos.contenido[0] : undefined;
  if (!cliente) {
    return respaldo;
  }
  return enTitulo(`${cliente.datosPersonales.nombre} ${cliente.datosPersonales.apellidoPaterno}`);
}

/** Login completo: sella la sesión, borra el desafío y dice a dónde ir. */
async function abrirSesionNueva(login: LoginRespuesta, desafio: DatosDesafio, idPeticion: string): Promise<NextResponse> {
  const nombre = await nombreVisible(login, idPeticion);
  const sesion = sesionDesdeLogin(login, {
    nombre,
    correoEnmascarado: desafio.correoEnmascarado,
    totpActivo: desafio.metodos.includes('TOTP'),
  });
  const cuerpo: RespuestaAcceso = { rol: sesion.rol, nombre, destino: destinoPorRol(sesion.rol) };
  const res = aplicarCookie(responderDatos(cuerpo), { valor: await sellarSesion(sesion), expira: sesion.expiraMaximo });
  if (login.dispositivo) {
    // El cliente pidió recordar este navegador: la llave queda cifrada en una cookie que vence con ella.
    const vence = Date.now() + login.dispositivo.venceEn * 1000;
    const correo = normalizarCorreo(login.usuario.correo) ?? login.usuario.correo;
    const valor = await sellarDispositivo({ llave: login.dispositivo.llave, correo, vence });
    res.cookies.set(COOKIE_DISPOSITIVO, valor, opcionesCookie(vence));
  }
  return borrarDesafio(res);
}

/** Pasos que usan el desafío: lo abre de la cookie o responde 401. */
async function conDesafio(
  req: NextRequest,
  paso: (desafio: DatosDesafio, cuerpo: Record<string, unknown>, idPeticion: string) => Promise<NextResponse>,
): Promise<NextResponse> {
  const rechazo = revisarPeticion(req, true);
  if (rechazo) {
    return rechazo;
  }
  const cuerpo = await leerCuerpo(req);
  if (cuerpo instanceof NextResponse) {
    return cuerpo;
  }
  const desafio = await abrirDesafio(req.cookies.get(COOKIE_DESAFIO)?.value);
  if (!desafio) {
    return borrarDesafio(responderError(401, DESAFIO_VENCIDO));
  }
  return paso(desafio, cuerpo, nuevoIdPeticion());
}

function falloConDesafio(resultado: Parameters<typeof responderFallo>[0]): NextResponse {
  const res = responderFallo(resultado);
  return DESAFIO_TERMINADO.has(resultado.error.tipo) ? borrarDesafio(res) : res;
}

export async function iniciar(req: NextRequest): Promise<NextResponse> {
  const rechazo = revisarPeticion(req, true);
  if (rechazo) {
    return rechazo;
  }
  const cuerpo = await leerCuerpo(req);
  if (cuerpo instanceof NextResponse) {
    return cuerpo;
  }
  const idPeticion = nuevoIdPeticion();
  const resultado = await llamarSpring('/auth/login', {
    cuerpo: {
      correo: texto(cuerpo.correo),
      password: texto(cuerpo.password),
      plataforma: 'WEB',
      dispositivo: describirDispositivo(req.headers.get('user-agent')),
    },
    esquema: esquemaDesafio,
    idPeticion,
  });
  if (!resultado.ok) {
    return responderFallo(resultado);
  }
  const { desafio, metodos, expiraEn, correoEnmascarado } = resultado.datos;
  const expira = Date.now() + expiraEn * 1000;
  const datosDesafio: DatosDesafio = { desafio, expira, metodos, correoEnmascarado };
  // El id del desafío nunca llega al navegador: queda cifrado en la cookie.
  const conDesafioEnCookie = async (res: NextResponse): Promise<NextResponse> => {
    res.cookies.set(COOKIE_DESAFIO, await sellarDesafio(datosDesafio), opcionesCookie(expira));
    return res;
  };

  // Si este navegador ya verificó hoy el segundo factor de este correo, se prueba su llave antes de pedir un código.
  const recordado = await abrirDispositivo(req.cookies.get(COOKIE_DISPOSITIVO)?.value);
  let olvidarDispositivo = false;
  if (recordado && recordado.correo === normalizarCorreo(texto(cuerpo.correo))) {
    const conLlave = await llamarSpring('/auth/segundo-factor', {
      cuerpo: { desafio, metodo: 'DISPOSITIVO', codigo: recordado.llave },
      esquema: esquemaLoginRespuesta,
      idPeticion,
    });
    if (conLlave.ok) {
      return abrirSesionNueva(conLlave.datos, datosDesafio, idPeticion);
    }
    if (conLlave.error.tipo === 'SESION_ACTIVA') {
      // El desafío quedó verificado: el diálogo de la otra sesión lo usa para reemplazarla.
      return conDesafioEnCookie(responderFallo(conLlave));
    }
    // Solo una llave que Spring ya no reconoce se borra; si Spring tardó o falló, sirve en el siguiente ingreso.
    olvidarDispositivo = conLlave.error.tipo === 'DISPOSITIVO_NO_RECORDADO';
  }
  const cuerpoRespuesta: RespuestaLogin = { metodos, expiraEn, correoEnmascarado };
  const res = await conDesafioEnCookie(responderDatos(cuerpoRespuesta));
  return olvidarDispositivo ? borrarCookie(res, COOKIE_DISPOSITIVO) : res;
}

export function enviarCodigo(req: NextRequest): Promise<NextResponse> {
  return conDesafio(req, async (desafio, _cuerpo, idPeticion) => {
    const resultado = await llamarSpring('/auth/segundo-factor/codigo-correo', {
      cuerpo: { desafio: desafio.desafio },
      esquema: esquemaEnvioCodigo,
      idPeticion,
    });
    return resultado.ok ? responderDatos(resultado.datos) : falloConDesafio(resultado);
  });
}

export function verificar(req: NextRequest): Promise<NextResponse> {
  return conDesafio(req, async (desafio, cuerpo, idPeticion) => {
    const resultado = await llamarSpring('/auth/segundo-factor', {
      cuerpo: {
        desafio: desafio.desafio,
        metodo: texto(cuerpo.metodo),
        codigo: texto(cuerpo.codigo),
        recordarDispositivo: cuerpo.recordarDispositivo === true,
      },
      esquema: esquemaLoginRespuesta,
      idPeticion,
    });
    // 409 SESION_ACTIVA y 401 CODIGO_INVALIDO conservan el desafío para reemplazar o reintentar.
    return resultado.ok ? abrirSesionNueva(resultado.datos, desafio, idPeticion) : falloConDesafio(resultado);
  });
}

export function reemplazar(req: NextRequest): Promise<NextResponse> {
  return conDesafio(req, async (desafio, _cuerpo, idPeticion) => {
    const resultado = await llamarSpring('/auth/sesion/reemplazo', {
      cuerpo: { desafio: desafio.desafio },
      esquema: esquemaLoginRespuesta,
      idPeticion,
    });
    return resultado.ok ? abrirSesionNueva(resultado.datos, desafio, idPeticion) : falloConDesafio(resultado);
  });
}

/**
 * Cierra en Spring si hay sesión; pase lo que pase, borra la cookie. Sin límite por IP: el límite protege los
 * pasos con credenciales, y un 429 aquí dejaría la sesión abierta en una computadora compartida.
 */
export async function cerrar(req: NextRequest): Promise<NextResponse> {
  const rechazo = revisarPeticion(req, false);
  if (rechazo) {
    return rechazo;
  }
  const sesion = await abrirSesion(req.cookies.get(COOKIE_SESION)?.value);
  if (sesion) {
    await llamarSpring('/auth/sesion/cierre', { jwt: sesion.jwt, esquema: z.unknown(), idPeticion: nuevoIdPeticion() });
  }
  return borrarDesafio(aplicarCookie(responderDatos({}), 'borrar'));
}

/**
 * Latido: no cuenta como actividad en Spring. Agrega si la app autenticadora está activa. Sin límite por IP: cada
 * pestaña lo manda cada minuto y, tras una IP compartida (un salón, una oficina), agotaría el de los ingresos.
 * Spring lo autentica con el JWT.
 */
export async function consultarSesion(req: NextRequest): Promise<NextResponse> {
  const rechazo = revisarPeticion(req, false);
  if (rechazo) {
    return rechazo;
  }
  const idPeticion = nuevoIdPeticion();
  const atendida = await conSesion(req, 'SESION', idPeticion, (sesion) =>
    llamarSpring('/auth/sesion/consulta', { jwt: sesion.jwt, esquema: esquemaSesion, idPeticion }),
  );
  if (atendida instanceof NextResponse) {
    return atendida;
  }
  const { resultado, sesion, cookie } = atendida;
  const res = resultado.ok ? responderDatos({ ...resultado.datos, totpActivo: sesion.totpActivo }) : responderFallo(resultado);
  return aplicarCookie(res, cookie);
}

/**
 * "Seguir aquí" del aviso de inactividad. Spring no tiene una ruta de actividad, y el latido y la renovación
 * no cuentan como tal: se usa la llamada autenticada más ligera que pueden hacer ambos roles.
 */
export async function registrarActividad(req: NextRequest): Promise<NextResponse> {
  // Sin límite por IP, igual que el latido: requiere sesión y Spring la autentica.
  const rechazo = revisarPeticion(req, false);
  if (rechazo) {
    return rechazo;
  }
  const idPeticion = nuevoIdPeticion();
  const atendida = await conSesion(req, 'SESION', idPeticion, (sesion) =>
    llamarSpring('/cuentas/consulta', { cuerpo: { tamanio: 1 }, jwt: sesion.jwt, esquema: z.unknown(), idPeticion }),
  );
  if (atendida instanceof NextResponse) {
    return atendida;
  }
  const { resultado, cookie } = atendida;
  return aplicarCookie(resultado.ok ? responderDatos({}) : responderFallo(resultado), cookie);
}
