import type { Cliente } from '@/compartido/contrato/clientes';
import type { EstatusCuenta, TipoMovimiento } from '@/compartido/contrato/cuentas';
import { enTitulo } from '@/compartido/formato/texto';

/** "Juan Perez Lopez": Spring guarda los nombres en mayúsculas y sin acentos. */
export function nombreCompleto(cliente: Cliente): string {
  const { nombre, segundoNombre, apellidoPaterno, apellidoMaterno } = cliente.datosPersonales;
  return enTitulo([nombre, segundoNombre, apellidoPaterno, apellidoMaterno].filter(Boolean).join(' '));
}

export const NOMBRE_ESTATUS_CUENTA: Record<EstatusCuenta, string> = {
  ACTIVA: 'Activa',
  INACTIVA: 'Inactiva',
  BLOQUEADA: 'Bloqueada',
  CANCELADA: 'Cancelada',
};

export const NOMBRE_MOVIMIENTO: Record<TipoMovimiento, string> = {
  ABONO: 'Abono',
  CARGO: 'Cargo',
  REINTEGRO: 'Reintegro',
};
