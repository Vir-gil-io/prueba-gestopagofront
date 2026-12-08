'use client';

import { useQuery } from '@tanstack/react-query';
import { consultarMovimientos } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

export function useMovimientos(numeroCuenta: string) {
  return useQuery({
    queryKey: [...CLAVE_EJECUTIVO, 'movimientos', numeroCuenta] as const,
    queryFn: ({ signal }) => consultarMovimientos(numeroCuenta, signal),
  });
}
