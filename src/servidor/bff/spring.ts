import 'server-only';
import { z } from 'zod';
import { esquemaErrorApi, type ErrorApiCuerpo } from '@/compartido/contrato/comun';
import { leerEntorno } from '@/servidor/entorno';
import { registrar } from '@/servidor/registro';

/** Render gratuito tarda de 30 a 60 s en despertar: no se corta antes. */
export const TIEMPO_SPRING_MS = 60_000;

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
 * Llamada a Spring de servidor a servidor (POST por omisión). Valida la respuesta con zod y registra un evento sin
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
  try {
    const respuesta = await fetch(`${apiUrl}${ruta}`, {
      method: op.metodo ?? 'POST',
      headers: encabezados,
      body: op.cuerpo === undefined ? undefined : JSON.stringify(op.cuerpo),
      signal: AbortSignal.timeout(op.tiempoMs ?? TIEMPO_SPRING_MS),
      cache: 'no-store',
      redirect: 'error',
    });
    resultado = interpretar(respuesta.status, await leerJson(respuesta), op.esquema, respuesta);
  } catch (error) {
    resultado = errorBff(esTiempoAgotado(error) ? 'BFF_TIEMPO_AGOTADO' : 'BFF_SIN_CONEXION');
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
