import { z } from 'zod';
import { fecha, fechaOpcional } from './comun';

export const esquemaEstatusCuenta = z.enum(['ACTIVA', 'INACTIVA', 'BLOQUEADA', 'CANCELADA']);
export type EstatusCuenta = z.infer<typeof esquemaEstatusCuenta>;

export const esquemaCuenta = z.object({
  id: z.number(),
  numeroCuenta: z.string(),
  clienteId: z.number(),
  saldo: z.number(),
  estatus: esquemaEstatusCuenta,
  fechaApertura: fecha,
  fechaActualizacion: fechaOpcional,
});
export type Cuenta = z.infer<typeof esquemaCuenta>;

export const esquemaTipoMovimiento = z.enum(['CARGO', 'REINTEGRO', 'ABONO']);
export type TipoMovimiento = z.infer<typeof esquemaTipoMovimiento>;

export const esquemaMovimiento = z.object({
  id: z.number(),
  numeroCuenta: z.string(),
  tipo: esquemaTipoMovimiento,
  monto: z.number(),
  saldoResultante: z.number(),
  concepto: z.string().nullish(),
  pagoId: z.number().nullish(),
  fecha,
});
export type Movimiento = z.infer<typeof esquemaMovimiento>;
