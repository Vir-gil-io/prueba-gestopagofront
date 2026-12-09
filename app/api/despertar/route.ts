import type { NextRequest, NextResponse } from 'next/server';
import { nuevoIdPeticion, responderDatos, responderFallo, revisarPeticion } from '@/servidor/bff/peticion';
import { despertarSpring } from '@/servidor/bff/spring';

/**
 * Despierta a Spring, que Render gratuito duerme tras 15 min sin tráfico. Lo llaman las pantallas públicas al abrirse,
 * así la API ya arrancó cuando la persona termina de escribir. Solo consulta la salud: no toca datos ni sesiones.
 */
export async function POST(req: NextRequest): Promise<NextResponse> {
  const rechazo = revisarPeticion(req, false);
  if (rechazo) {
    return rechazo;
  }
  const resultado = await despertarSpring(nuevoIdPeticion());
  return resultado.ok ? responderDatos({}) : responderFallo(resultado);
}
