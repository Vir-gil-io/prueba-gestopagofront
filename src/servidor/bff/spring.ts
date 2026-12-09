import 'server-only';
import { z } from 'zod';
import { esquemaErrorApi, type ErrorApiCuerpo } from '@/compartido/contrato/comun';
import { leerEntorno } from '@/servidor/entorno';
import { registrar } from '@/servidor/registro';

/** Tiempo de cada llamada, ya con Spring despierto. */
export const TIEMPO_SPRING_MS = 60_000;

/** La salud de Spring: pública, sin token y sin efectos. Basta una petición para que Render despierte la API. */
export const RUTA_SALUD_SPRING = '/actuator/health';

/**
 * Render gratuito tarda hasta unos 3 min en despertar la API y retiene la petición mientras tanto. Cada intento de
 * salud espera un minuto; si vence, se vuelve a intentar.
 */
export const TIEMPO_DESPERTAR_MS = 60_000;

/** Intentos antes de rendirse: unos 4 min en total, más que el arranque más lento que se ha medido. */
export const INTENTOS_DESPERTAR = 4;

/** Espera antes de reintentar cuando Render contesta con su página de error en lugar de retener la petición. */
export const PAUSA_DESPERTAR_MS = 5_000;

/** Render duerme la API tras 15 min sin tráfico. Si Spring contestó hace menos de 10 min, sigue despierto. */
export const VIGENCIA_DESPIERTO_MS = 10 * 60_000;

export type ResultadoSpring<T> =
  | { ok: true; status: number; mensaje: string; datos: T }
  | { ok: false; status: number; error: ErrorApiCuerpo; reintentarEnSegundos?: number };

export interface OpcionesSpring<T> {
  cuerpo?: unknown;
  jwt?: string;
  esquema: z.ZodType<T>;
  tiempoMs?: number;
  idPeticion: string;
  /** POST salvo que la ruta diga otra cosa (la baja de un cliente es PATCH en Spring). */
  metodo?: 'POST' | 'PATCH';
}

const ERRORES_BFF = {
  BFF_TIEMPO_AGOTADO: { status: 504, mensaje: 'El servidor tardó demasiado en responder.' },
  BFF_SIN_CONEXION: {
    status: 502,
    mensaje: 'No pudimos comunicarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.',
  },
  BFF_RESPUESTA_INVALIDA: { status: 502, mensaje: 'Recibimos una respuesta que no pudimos interpretar.' },
} as const;

type TipoErrorBff = keyof typeof ERRORES_BFF;

function errorBff(tipo: TipoErrorBff): { ok: false; status: number; error: ErrorApiCuerpo } {
  const { status, mensaje } = ERRORES_BFF[tipo];
  return { ok: false, status, error: { tipo, mensaje, errores: [] } };
}

function nivelPara(status: number): 'info' | 'warn' | 'error' {
  if (status >= 500) {
    return 'error';
  }
  return status >= 400 ? 'warn' : 'info';
}

function segundosDeEspera(respuesta: Response): number | undefined {
  const valor = respuesta.headers.get('retry-after');
  if (valor === null || !/^\d+$/.test(valor.trim())) {
    return undefined;
  }
  return Number(valor);
}

function esTiempoAgotado(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError');
}

/**
 * `true` si quien contestó fue Spring. Un 5xx sin JSON es la página de error del proxy de Render: la API todavía no
 * despierta. Un 5xx con JSON sí es de Spring (por ejemplo, la salud DOWN).
 */
function respondioSpring(status: number, json: unknown): boolean {
  return status < 500 || json !== undefined;
}

/** Última vez que Spring contestó. En memoria: basta para una sola instancia (Railway), como el límite por IP. */
let ultimaRespuesta: number | null = null;
let despertando: Promise<TipoErrorBff | null> | null = null;

/** Solo para las pruebas: como si Spring nunca hubiera contestado. */
export function olvidarDespertar(): void {
  ultimaRespuesta = null;
  despertando = null;
}

interface IntentoSalud {
  status: number;
  falla: TipoErrorBff | null;
}

/** Un intento de salud. Repetirlo no tiene efectos: es un GET que no toca datos. */
async function intentarSalud(apiUrl: string): Promise<IntentoSalud> {
  try {
    const respuesta = await fetch(`${apiUrl}${RUTA_SALUD_SPRING}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIEMPO_DESPERTAR_MS),
      cache: 'no-store',
      redirect: 'error',
    });
    if (respondioSpring(respuesta.status, await leerJson(respuesta))) {
      ultimaRespuesta = Date.now();
      return { status: respuesta.status, falla: null };
    }
    return { status: respuesta.status, falla: 'BFF_RESPUESTA_INVALIDA' };
  } catch (error) {
    return { status: 0, falla: esTiempoAgotado(error) ? 'BFF_TIEMPO_AGOTADO' : 'BFF_SIN_CONEXION' };
  }
}

/**
 * Consulta la salud hasta INTENTOS_DESPERTAR veces mientras la falla sea de una API que sigue arrancando (tiempo
 * agotado o la página de error de Render). Sin conexión no se reintenta: el proxy de Render acepta la conexión aunque
 * la API duerma. Registra un solo evento con la duración total.
 */
async function consultarSalud(apiUrl: string, idPeticion: string): Promise<TipoErrorBff | null> {
  const inicio = performance.now();
  let intento = await intentarSalud(apiUrl);
  const reintentable = () => intento.falla === 'BFF_TIEMPO_AGOTADO' || intento.falla === 'BFF_RESPUESTA_INVALIDA';
  for (let numero = 2; numero <= INTENTOS_DESPERTAR && reintentable(); numero++) {
    // Si Render contestó con su página de error, se le da un respiro; si retuvo la petición hasta vencer, ya pasó un
    // minuto.
    if (intento.falla === 'BFF_RESPUESTA_INVALIDA') {
      await new Promise((resolver) => setTimeout(resolver, PAUSA_DESPERTAR_MS));
    }
    intento = await intentarSalud(apiUrl);
  }
  const { status, falla } = intento;
  registrar({
    nivel: falla ? 'warn' : 'info',
    idPeticion,
    ruta: RUTA_SALUD_SPRING,
    estado: falla ? ERRORES_BFF[falla].status : status,
    duracionMs: Math.round(performance.now() - inicio),
    ...(falla ? { tipo: falla } : {}),
  });
  return falla;
}

/**
 * Espera a que Spring esté despierto: termina en seguida si contestó hace menos de 10 min; si no, consulta la salud
 * (hasta unos 4 min con los reintentos). Las llamadas que llegan mientras despierta comparten la misma consulta.
 * Devuelve el error del BFF si Spring no despertó.
 */
function asegurarDespierto(apiUrl: string, idPeticion: string): Promise<TipoErrorBff | null> {
  if (ultimaRespuesta !== null && Date.now() - ultimaRespuesta < VIGENCIA_DESPIERTO_MS) {
    return Promise.resolve(null);
  }
  despertando ??= consultarSalud(apiUrl, idPeticion).finally(() => {
    despertando = null;
  });
  return despertando;
}

/** Despierta a Spring sin llamar a ninguna ruta de negocio (POST /api/despertar). */
export async function despertarSpring(
  idPeticion: string,
): Promise<{ ok: true } | Extract<ResultadoSpring<never>, { ok: false }>> {
  const falla = await asegurarDespierto(leerEntorno().apiUrl, idPeticion);
  return falla ? errorBff(falla) : { ok: true };
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return JSON.parse(await respuesta.text());
  } catch {
    return undefined;
  }
}

function interpretar<T>(status: number, json: unknown, esquema: z.ZodType<T>, respuesta: Response): ResultadoSpring<T> {
  if (status >= 200 && status < 300) {
    const sobre = z.object({ mensaje: z.string().nullish(), datos: esquema }).safeParse(json);
    return sobre.success
      ? { ok: true, status, mensaje: sobre.data.mensaje ?? '', datos: sobre.data.datos as T }
      : errorBff('BFF_RESPUESTA_INVALIDA');
  }
  const error = esquemaErrorApi.safeParse(json);
  if (!error.success) {
    return errorBff('BFF_RESPUESTA_INVALIDA');
  }
  const reintentarEnSegundos = segundosDeEspera(respuesta);
  return reintentarEnSegundos === undefined
    ? { ok: false, status, error: error.data }
    : { ok: false, status, error: error.data, reintentarEnSegundos };
}

/**
 * Llamada a Spring de servidor a servidor (POST por omisión). Primero se asegura de que Spring esté despierto; la
 * espera de Render no se descuenta del tiempo de la llamada. Valida la respuesta con zod y registra un evento sin
 * datos sensibles.
 */
export async function llamarSpring<T>(ruta: string, op: OpcionesSpring<T>): Promise<ResultadoSpring<T>> {
  const { apiUrl } = leerEntorno();
  const inicio = performance.now();
  const encabezados: Record<string, string> = { Accept: 'application/json' };
  if (op.cuerpo !== undefined) {
    encabezados['Content-Type'] = 'application/json';
  }
  if (op.jwt) {
    encabezados.Authorization = `Bearer ${op.jwt}`;
  }

  let resultado: ResultadoSpring<T>;
  const falla = await asegurarDespierto(apiUrl, op.idPeticion);
  if (falla) {
    resultado = errorBff(falla);
  } else {
    try {
      const respuesta = await fetch(`${apiUrl}${ruta}`, {
        method: op.metodo ?? 'POST',
        headers: encabezados,
        body: op.cuerpo === undefined ? undefined : JSON.stringify(op.cuerpo),
        signal: AbortSignal.timeout(op.tiempoMs ?? TIEMPO_SPRING_MS),
        cache: 'no-store',
        redirect: 'error',
      });
      const json = await leerJson(respuesta);
      if (respondioSpring(respuesta.status, json)) {
        ultimaRespuesta = Date.now();
      }
      resultado = interpretar(respuesta.status, json, op.esquema, respuesta);
    } catch (error) {
      resultado = errorBff(esTiempoAgotado(error) ? 'BFF_TIEMPO_AGOTADO' : 'BFF_SIN_CONEXION');
    }
  }

  registrar({
    nivel: nivelPara(resultado.status),
    idPeticion: op.idPeticion,
    ruta,
    estado: resultado.status,
    duracionMs: Math.round(performance.now() - inicio),
    ...(resultado.ok ? {} : { tipo: resultado.error.tipo }),
  });
  return resultado;
}
