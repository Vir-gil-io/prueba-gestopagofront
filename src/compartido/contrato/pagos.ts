import { z } from 'zod';
import { fecha, fechaOpcional } from './comun';

export const esquemaEstatusPago = z.enum(['PENDIENTE', 'EN_VERIFICACION', 'APLICADO', 'RECHAZADO', 'CONCILIACION_MANUAL']);
export type EstatusPago = z.infer<typeof esquemaEstatusPago>;

export const esquemaPago = z.object({
  id: z.number(),
  numeroCuenta: z.string(),
  idServicio: z.number(),
  idProducto: z.number(),
  servicio: z.string().nullish(),
  producto: z.string().nullish(),
  referencia: z.string().nullish(),
  telefono: z.string().nullish(),
  monto: z.number(),
  comision: z.number().nullish(),
  total: z.number(),
  estatus: esquemaEstatusPago,
  descripcionEstatus: z.string().nullish(),
  numeroAutorizacion: z.string().nullish(),
  /** Solo llega cuando el pago está APLICADO y es de un producto canjeable. */
  pin: z.string().nullish(),
  instrucciones: z.string().nullish(),
  fechaCreacion: fecha,
  fechaResolucion: fechaOpcional,
});
export type Pago = z.infer<typeof esquemaPago>;
