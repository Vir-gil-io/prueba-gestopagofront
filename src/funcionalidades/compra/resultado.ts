import { useMemo } from 'react';
import { z } from 'zod';
import { borrarDeSesion, escribirEnSesion, leerDeSesion, useTextoDeSesion } from '@/compartido/almacenSesion';
import { esquemaPago, type Pago } from '@/compartido/contrato/pagos';
import { esquemaSeleccion, type SeleccionCompra } from '../catalogo/seleccion';

/**
 * Lo que la confirmación deja a /compra/resultado. Va en sessionStorage: una recarga del resultado lo vuelve a
 * mostrar y cerrar la pestaña lo olvida. `pago` es null cuando el servidor rechazó sin devolver el pago; entonces
 * el comprobante se arma con la selección.
 */
export interface ResultadoCompraGuardado {
  estado: 'aplicada' | 'rechazada' | 'pendiente';
  mensaje: string | null;
  pago: Pago | null;
  seleccion: SeleccionCompra | null;
}

const esquemaResultado: z.ZodType<ResultadoCompraGuardado> = z.object({
  estado: z.enum(['aplicada', 'rechazada', 'pendiente']),
  mensaje: z.string().nullable(),
  pago: esquemaPago.nullable(),
  seleccion: esquemaSeleccion.nullable(),
});

const CLAVE = 'ventanilla:resultado';

function interpretar(texto: string | null): ResultadoCompraGuardado | null {
  if (!texto) {
    return null;
  }
  try {
    const resultado = esquemaResultado.safeParse(JSON.parse(texto));
    return resultado.success && (resultado.data.pago || resultado.data.seleccion) ? resultado.data : null;
  } catch {
    return null;
  }
}

export function guardarResultado(resultado: ResultadoCompraGuardado): void {
  escribirEnSesion(CLAVE, JSON.stringify(resultado));
}

export function leerResultado(): ResultadoCompraGuardado | null {
  return interpretar(leerDeSesion(CLAVE));
}

export function borrarResultado(): void {
  borrarDeSesion(CLAVE);
}

/** Para componentes: `undefined` mientras se hidrata; `null` si no hay resultado guardado. */
export function useResultadoGuardado(): ResultadoCompraGuardado | null | undefined {
  const texto = useTextoDeSesion(CLAVE);
  return useMemo(() => (texto === undefined ? undefined : interpretar(texto)), [texto]);
}
