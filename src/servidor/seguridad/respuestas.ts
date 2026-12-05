import 'server-only';
import { NextResponse } from 'next/server';
import type { Rol } from '@/compartido/contrato/autenticacion';
import type { ErrorApiCuerpo } from '@/compartido/contrato/comun';

/** Error hacia el navegador con la misma forma que los de Spring ({ codigo: 1, mensaje, tipo, errores }). */
export function responderError(status: number, error: ErrorApiCuerpo, encabezados?: HeadersInit): NextResponse {
  const cuerpo = error.sesionActiva
    ? { codigo: 1, mensaje: error.mensaje, tipo: error.tipo, errores: error.errores, sesionActiva: error.sesionActiva }
    : { codigo: 1, mensaje: error.mensaje, tipo: error.tipo, errores: error.errores };
  return NextResponse.json(cuerpo, { status, headers: encabezados });
}

export function destinoPorRol(rol: Rol): '/catalogo' | '/ejecutivo/clientes' {
  return rol === 'EJECUTIVO' ? '/ejecutivo/clientes' : '/catalogo';
}
