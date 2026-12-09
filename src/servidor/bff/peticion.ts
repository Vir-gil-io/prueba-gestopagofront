import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import type { z } from 'zod';
import type { ErrorApiCuerpo } from '@/compartido/contrato/comun';
import { limitarPorIp } from '@/servidor/seguridad/limite';
import { verificarOrigen } from '@/servidor/seguridad/origen';
import { responderError } from '@/servidor/seguridad/respuestas';
import type { ResultadoSpring } from './spring';

export function nuevoIdPeticion(): string {
  return crypto.randomUUID();
}

/** Origen propio y, si se pide, límite por IP. Devuelve la respuesta de rechazo o null para seguir. */
export function revisarPeticion(req: NextRequest, conLimite: boolean): NextResponse | null {
  const rechazo = verificarOrigen(req);
  if (rechazo) {
    return responderError(403, rechazo);
  }
  if (conLimite) {
    const limite = limitarPorIp(req);
    if (!limite.permitido) {
      return responderError(
        429,
        {
          tipo: 'DEMASIADAS_SOLICITUDES',
          mensaje: 'Hiciste demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
          errores: [],
        },
        { 'Retry-After': String(limite.reintentarEnSegundos) },
      );
    }
  }
  return null;
}

const CUERPO_INVALIDO: ErrorApiCuerpo = {
  tipo: 'CUERPO_INVALIDO',
  mensaje: 'La solicitud no tiene un formato válido.',
  errores: [],
};

/** Cuerpo JSON de la petición. Un cuerpo vacío cuenta como {}; cualquier otra cosa que no sea un objeto, no. */
export async function leerCuerpo(req: NextRequest): Promise<Record<string, unknown> | NextResponse> {
  const texto = await req.text();
  if (texto.trim() === '') {
    return {};
  }
  try {
    const valor: unknown = JSON.parse(texto);
    if (valor !== null && typeof valor === 'object' && !Array.isArray(valor)) {
      return valor as Record<string, unknown>;
    }
  } catch {
    // Se responde abajo.
  }
  return responderError(400, CUERPO_INVALIDO);
}

/**
 * Para las rutas que solo aceptan una forma exacta: devuelve el cuerpo ya transformado por el esquema o el 400.
 * Sin esquema, el cuerpo pasa tal cual y Spring valida.
 */
export function prepararCuerpo(
  cuerpo: Record<string, unknown>,
  esquema: z.ZodType<Record<string, unknown>> | undefined,
): Record<string, unknown> | NextResponse {
  if (!esquema) {
    return cuerpo;
  }
  const resultado = esquema.safeParse(cuerpo);
  return resultado.success ? resultado.data : responderError(400, CUERPO_INVALIDO);
}

/** Éxito hacia el navegador: los datos tal cual, sin el sobre de Spring. `null` se responde como {}. */
export function responderDatos(datos: unknown, status = 200): NextResponse {
  return NextResponse.json(datos ?? {}, { status });
}

/** Error de Spring hacia el navegador, conservando Retry-After. */
export function responderFallo(resultado: Extract<ResultadoSpring<unknown>, { ok: false }>): NextResponse {
  const encabezados =
    resultado.reintentarEnSegundos === undefined ? undefined : { 'Retry-After': String(resultado.reintentarEnSegundos) };
  return responderError(resultado.status, resultado.error, encabezados);
}
