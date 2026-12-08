/** Todas las consultas del panel empiezan con esta clave; un abono invalida cuentas, movimientos y abonos. */
export const CLAVE_EJECUTIVO = ['ejecutivo'] as const;

export const CLAVES_TRAS_ABONO = [
  [...CLAVE_EJECUTIVO, 'cuentas'],
  [...CLAVE_EJECUTIVO, 'movimientos'],
  [...CLAVE_EJECUTIVO, 'abonos'],
] as const;
