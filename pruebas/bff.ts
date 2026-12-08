import { vi } from 'vitest';
import { respuestaJson } from './consultas';

type Manejador = (cuerpo: Record<string, unknown> | undefined) => Response | Promise<Response>;

export interface LlamadaBff {
  ruta: string;
  cuerpo: Record<string, unknown> | undefined;
}

/** Sustituye fetch por un BFF simulado: cada ruta responde con su manejador y se registran las llamadas. */
export function simularBff(rutas: Record<string, Manejador>) {
  const llamadas: LlamadaBff[] = [];
  const espia = vi.fn(async (url: string, init?: RequestInit) => {
    const cuerpo = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    llamadas.push({ ruta: url, cuerpo });
    const manejador = rutas[url];
    if (!manejador) {
      throw new Error(`Ruta sin simular: ${url}`);
    }
    return manejador(cuerpo);
  });
  vi.stubGlobal('fetch', espia);
  return {
    llamadas,
    llamadasA: (ruta: string) => llamadas.filter((llamada) => llamada.ruta === ruta),
  };
}

export function exito(datos: unknown, status = 200): Response {
  return respuestaJson(datos, status);
}

export function fallo(
  status: number,
  tipo: string,
  mensaje: string,
  extra: Record<string, unknown> = {},
  encabezados: Record<string, string> = {},
): Response {
  return respuestaJson({ codigo: 1, tipo, mensaje, errores: [], ...extra }, status, encabezados);
}
