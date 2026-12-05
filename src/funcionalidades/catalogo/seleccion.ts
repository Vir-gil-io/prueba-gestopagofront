import { useMemo } from 'react';
import { z } from 'zod';
import { borrarDeSesion, escribirEnSesion, leerDeSesion, useTextoDeSesion } from '@/compartido/almacenSesion';
import { esquemaDatoPago } from '@/compartido/contrato/catalogo';

/** Lo que el cliente eligió en el detalle del servicio y que la confirmación muestra antes de pagar. */
export interface SeleccionCompra {
  idServicio: number;
  servicio: string;
  urlLogo: string | null;
  idProducto: number;
  producto: string;
  tipoFront: 1 | 2;
  datoPago: z.infer<typeof esquemaDatoPago>;
  monto: number;
  comision: number;
  total: number;
  referencia: string | null;
  telefono: string | null;
}

export const esquemaSeleccion: z.ZodType<SeleccionCompra> = z.object({
  idServicio: z.number().int().positive(),
  servicio: z.string(),
  urlLogo: z.string().nullable(),
  idProducto: z.number().int(),
  producto: z.string(),
  tipoFront: z.union([z.literal(1), z.literal(2)]),
  datoPago: esquemaDatoPago,
  monto: z.number().positive(),
  comision: z.number().nonnegative(),
  total: z.number().positive(),
  referencia: z.string().nullable(),
  telefono: z.string().nullable(),
});

const CLAVE = 'ventanilla:seleccion';

function interpretar(texto: string | null): SeleccionCompra | null {
  if (!texto) {
    return null;
  }
  try {
    const resultado = esquemaSeleccion.safeParse(JSON.parse(texto));
    return resultado.success ? resultado.data : null;
  } catch {
    return null;
  }
}

export function guardarSeleccion(seleccion: SeleccionCompra): void {
  escribirEnSesion(CLAVE, JSON.stringify(seleccion));
}

/** La selección guardada, o `null` si no hay o si alguien la alteró. */
export function leerSeleccion(): SeleccionCompra | null {
  return interpretar(leerDeSesion(CLAVE));
}

export function borrarSeleccion(): void {
  borrarDeSesion(CLAVE);
}

/** Para componentes: `undefined` mientras se hidrata; `null` si no hay selección válida. */
export function useSeleccionGuardada(): SeleccionCompra | null | undefined {
  const texto = useTextoDeSesion(CLAVE);
  return useMemo(() => (texto === undefined ? undefined : interpretar(texto)), [texto]);
}
