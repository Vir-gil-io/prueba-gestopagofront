import { esquemaErrorApi } from '@/compartido/contrato/comun';
import { ErrorApi } from './ErrorApi';

const MENSAJE_SIN_CONEXION = 'No hay conexión. Revisa tu red e inténtalo de nuevo.';
const MENSAJE_RESPUESTA_INVALIDA = 'Recibimos una respuesta que no pudimos leer. Inténtalo de nuevo.';

function esCancelacion(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError';
}

async function leerJson(respuesta: Response): Promise<unknown> {
  try {
    return await respuesta.json();
  } catch {
    return undefined;
  }
}

function segundosDeEspera(valor: string | null): number | undefined {
  const segundos = Number.parseInt(valor ?? '', 10);
  return Number.isFinite(segundos) && segundos >= 0 ? segundos : undefined;
}

/**
 * Llama a una ruta del BFF. Siempre es POST con JSON y el encabezado `X-Ventanilla`, que el BFF exige para
 * descartar peticiones de otros sitios. Una cancelación (AbortSignal) se propaga tal cual.
 */
export async function pedir<T>(ruta: `/api/${string}`, cuerpo?: unknown, op: { signal?: AbortSignal } = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Ventanilla': '1' },
      body: JSON.stringify(cuerpo ?? {}),
      credentials: 'same-origin',
      cache: 'no-store',
      signal: op.signal ?? null,
    });
  } catch (error) {
    if (esCancelacion(error)) {
      throw error;
    }
    throw new ErrorApi(0, 'SIN_CONEXION', MENSAJE_SIN_CONEXION);
  }

  const datos = await leerJson(respuesta);
  if (respuesta.ok && datos !== undefined) {
    return datos as T;
  }
  const error = respuesta.ok ? null : esquemaErrorApi.safeParse(datos);
  if (!error?.success) {
    throw new ErrorApi(respuesta.status, 'RESPUESTA_INVALIDA', MENSAJE_RESPUESTA_INVALIDA);
  }
  const reintentarEnSegundos = segundosDeEspera(respuesta.headers.get('Retry-After'));
  throw new ErrorApi(respuesta.status, error.data.tipo, error.data.mensaje, {
    errores: error.data.errores,
    ...(error.data.sesionActiva ? { sesionActiva: error.data.sesionActiva } : {}),
    ...(reintentarEnSegundos === undefined ? {} : { reintentarEnSegundos }),
  });
}
