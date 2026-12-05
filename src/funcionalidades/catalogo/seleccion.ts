import { z } from 'zod';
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

const esquemaSeleccion: z.ZodType<SeleccionCompra> = z.object({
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

/** sessionStorage vive solo en esta pestaña y se borra al cerrarla. En el servidor no existe. */
function almacen(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    // Algunos navegadores lo bloquean (modo privado estricto): se sigue sin recordar la selección.
    return null;
  }
}

export function guardarSeleccion(seleccion: SeleccionCompra): void {
  try {
    almacen()?.setItem(CLAVE, JSON.stringify(seleccion));
  } catch {
    // Sin espacio o bloqueado: la confirmación pedirá elegir de nuevo.
  }
}

/** La selección guardada, o `null` si no hay o si alguien la alteró. */
export function leerSeleccion(): SeleccionCompra | null {
  const texto = almacen()?.getItem(CLAVE);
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

export function borrarSeleccion(): void {
  almacen()?.removeItem(CLAVE);
}
