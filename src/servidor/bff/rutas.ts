import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import QRCode from 'qrcode';
import { z } from 'zod';
import { esquemaRecuperacionSolicitada } from '@/compartido/contrato/autenticacion';
import { esquemaServicio } from '@/compartido/contrato/catalogo';
import { esquemaCliente, esquemaCodigoPostal, esquemaEstado, esquemaPais } from '@/compartido/contrato/clientes';
import { esquemaPagina } from '@/compartido/contrato/comun';
import { esquemaCuenta, esquemaMovimiento } from '@/compartido/contrato/cuentas';
import { esquemaPago } from '@/compartido/contrato/pagos';
import { esquemaCodigosRecuperacion, esquemaEnrolamientoTotp } from '@/compartido/contrato/seguridad';
import { responderError } from '@/servidor/seguridad/respuestas';
import { sellarSesion, type DatosSesion } from '@/servidor/sesion/cookies';
import { leerCuerpo, nuevoIdPeticion, prepararCuerpo, responderDatos, responderFallo, revisarPeticion } from './peticion';
import { aplicarCookie, conSesion, type Acceso, type CambioCookie } from './sesionVigente';
import { llamarSpring, type ResultadoSpring } from './spring';

interface RutaBff {
  spring: string;
  acceso: Acceso;
  esquema: z.ZodType;
  tiempoMs?: number;
  metodo?: 'PATCH';
  /** Forma exacta del cuerpo del navegador; lo que no cumple responde 400 sin llamar a Spring. */
  entrada?: z.ZodType<Record<string, unknown>>;
  transformar?: (datos: unknown) => Promise<unknown>;
  alExito?: (s: DatosSesion) => Partial<DatosSesion>;
}

/** Spring omite `datos` cuando es nulo (@JsonInclude NON_NULL), así que la llave puede faltar. */
const sinDatos = z.unknown().optional();

/**
 * Baja y reactivación: el navegador manda solo el identificador y el BFF pone el estatus, así estas rutas no sirven
 * para editar otros datos.
 */
const idCliente = z.object({ id: z.number().int().positive().max(2_147_483_647) }).strict();
const entradaBaja = idCliente.transform(({ id }) => ({ id, activo: false }));
const entradaReactivacion = idCliente.transform(({ id }) => ({ id, activo: true }));
const entradaReactivacionCuenta = z
  .object({ numeroCuenta: z.string().regex(/^\d{10}$/) })
  .strict()
  .transform(({ numeroCuenta }) => ({ numeroCuenta, estatus: 'ACTIVA' }));

/** "Olvidé mi contraseña": solo los campos de cada paso; Spring valida el formato. */
const entradaSolicitudRestablecimiento = z.object({ correo: z.string().max(100) }).strict();
const entradaRestablecimiento = z
  .object({ correo: z.string().max(100), codigo: z.string().max(20), nueva: z.string().max(200) })
  .strict();

function ruta(spring: string, acceso: Acceso, esquema: z.ZodType, extra: Partial<RutaBff> = {}): RutaBff {
  return { spring, acceso, esquema, ...extra };
}

/**
 * Lista blanca del BFF: lo que no está aquí responde 404 sin llamar a Spring. La clave es la ruta del
 * navegador sin "/api". Nunca se expone POST /productos/gestopago/sincronizar (gasta las 3 llamadas del día).
 */
export const RUTAS_BFF: Readonly<Record<string, RutaBff>> = Object.freeze({
  '/productos/consulta': ruta('/productos/consulta', 'SESION', esquemaPagina(esquemaServicio)),
  '/productos/detalle': ruta('/productos/detalle', 'SESION', esquemaServicio),
  '/catalogos/paises/consulta': ruta('/catalogos/paises/consulta', 'PUBLICA', z.array(esquemaPais)),
  '/catalogos/estados/consulta': ruta('/catalogos/estados/consulta', 'PUBLICA', z.array(esquemaEstado)),
  '/catalogos/codigos-postales/consulta': ruta('/catalogos/codigos-postales/consulta', 'PUBLICA', esquemaCodigoPostal),
  // El registro no devuelve la cuenta ni el usuario al navegador: solo que quedó listo.
  '/clientes': ruta('/clientes', 'PUBLICA', sinDatos, { transformar: async () => ({ listo: true }) }),
  '/clientes/consulta': ruta('/clientes/consulta', 'SESION', esquemaPagina(esquemaCliente)),
  // Baja lógica: Spring inactiva al usuario y sus cuentas activas y cierra su sesión; nada se borra.
  '/clientes/baja': ruta('/clientes', 'EJECUTIVO', esquemaCliente, { metodo: 'PATCH', entrada: entradaBaja }),
  // Reactivar devuelve al cliente y a su usuario; sus cuentas se reactivan una por una con /cuentas/reactivacion.
  '/clientes/reactivacion': ruta('/clientes', 'EJECUTIVO', esquemaCliente, { metodo: 'PATCH', entrada: entradaReactivacion }),
  '/cuentas/consulta': ruta('/cuentas/consulta', 'SESION', esquemaPagina(esquemaCuenta)),
  '/cuentas/movimientos/consulta': ruta('/cuentas/movimientos/consulta', 'SESION', esquemaPagina(esquemaMovimiento)),
  '/cuentas/abonos': ruta('/cuentas/abonos', 'EJECUTIVO', esquemaMovimiento),
  '/cuentas/reactivacion': ruta('/cuentas', 'EJECUTIVO', esquemaCuenta, { metodo: 'PATCH', entrada: entradaReactivacionCuenta }),
  '/usuarios/segundo-factor/reinicio': ruta('/usuarios/segundo-factor/reinicio', 'EJECUTIVO', sinDatos),
  // Spring espera hasta 65 s al proveedor antes de responder 202.
  '/pagos': ruta('/pagos', 'CLIENTE', esquemaPago, { tiempoMs: 70_000 }),
  '/pagos/consulta': ruta('/pagos/consulta', 'CLIENTE', esquemaPagina(esquemaPago)),
  '/pagos/verificacion': ruta('/pagos/verificacion', 'CLIENTE', esquemaPago),
  '/auth/contrasena/cambio': ruta('/auth/contrasena/cambio', 'SESION', sinDatos),
  // Públicas y con el límite por IP de /auth/. La primera responde igual aunque el correo no esté registrado.
  '/auth/contrasena/recuperacion': ruta('/auth/contrasena/recuperacion', 'PUBLICA', esquemaRecuperacionSolicitada, {
    entrada: entradaSolicitudRestablecimiento,
  }),
  '/auth/contrasena/restablecimiento': ruta('/auth/contrasena/restablecimiento', 'PUBLICA', sinDatos, {
    entrada: entradaRestablecimiento,
  }),
  '/auth/recuperacion/regeneracion': ruta('/auth/recuperacion/regeneracion', 'SESION', esquemaCodigosRecuperacion),
  '/auth/totp/enrolamiento': ruta('/auth/totp/enrolamiento', 'SESION', esquemaEnrolamientoTotp, {
    transformar: async (datos) => {
      const { uriOtpauth, secreto } = esquemaEnrolamientoTotp.parse(datos);
      const qr = await QRCode.toDataURL(uriOtpauth, { errorCorrectionLevel: 'M', margin: 1, width: 240 });
      return { qr, secreto };
    },
  }),
  '/auth/totp/activacion': ruta('/auth/totp/activacion', 'SESION', esquemaCodigosRecuperacion, {
    alExito: () => ({ totpActivo: true }),
  }),
  '/auth/totp/desactivacion': ruta('/auth/totp/desactivacion', 'SESION', sinDatos, {
    alExito: () => ({ totpActivo: false }),
  }),
});

const NO_ENCONTRADA = { tipo: 'RUTA_NO_ENCONTRADA', mensaje: 'Esta operación no existe.', errores: [] };

async function responderResultado(
  definicion: RutaBff,
  resultado: ResultadoSpring<unknown>,
  cookie: CambioCookie = null,
): Promise<NextResponse> {
  if (!resultado.ok) {
    return aplicarCookie(responderFallo(resultado), cookie);
  }
  const datos = definicion.transformar ? await definicion.transformar(resultado.datos) : resultado.datos;
  return aplicarCookie(responderDatos(datos, resultado.status), cookie);
}

/**
 * Atiende /api/<ruta> según la lista blanca. El cuerpo llega a Spring tal cual, salvo en las rutas con `entrada`:
 * Spring valida y autoriza.
 */
export async function atenderRuta(req: NextRequest, segmentos: string[]): Promise<NextResponse> {
  const clave = `/${segmentos.join('/')}`;
  const rechazo = revisarPeticion(req, clave.startsWith('/auth/'));
  if (rechazo) {
    return rechazo;
  }
  const definicion = Object.hasOwn(RUTAS_BFF, clave) ? RUTAS_BFF[clave] : undefined;
  if (!definicion) {
    return responderError(404, NO_ENCONTRADA);
  }
  const leido = await leerCuerpo(req);
  const cuerpo = leido instanceof NextResponse ? leido : prepararCuerpo(leido, definicion.entrada);
  if (cuerpo instanceof NextResponse) {
    return cuerpo;
  }
  const idPeticion = nuevoIdPeticion();
  const opciones = {
    cuerpo,
    esquema: definicion.esquema,
    tiempoMs: definicion.tiempoMs,
    idPeticion,
    ...(definicion.metodo ? { metodo: definicion.metodo } : {}),
  };

  if (definicion.acceso === 'PUBLICA') {
    // Una ruta pública nunca envía el JWT, aunque haya sesión.
    return responderResultado(definicion, await llamarSpring(definicion.spring, opciones));
  }

  const atendida = await conSesion(req, definicion.acceso, idPeticion, (sesion) =>
    llamarSpring(definicion.spring, { ...opciones, jwt: sesion.jwt }),
  );
  if (atendida instanceof NextResponse) {
    return atendida;
  }
  let cookie = atendida.cookie;
  if (atendida.resultado.ok && definicion.alExito) {
    const actualizada = { ...atendida.sesion, ...definicion.alExito(atendida.sesion) };
    cookie = { valor: await sellarSesion(actualizada), expira: actualizada.expiraMaximo };
  }
  return responderResultado(definicion, atendida.resultado, cookie);
}
