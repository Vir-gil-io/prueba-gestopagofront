'use client';

import { useQuery } from '@tanstack/react-query';
import { consultarCuentasDeCliente } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

export function useCuentasDeCliente(clienteId: number) {
  return useQuery({
    queryKey: [...CLAVE_EJECUTIVO, 'cuentas', clienteId] as const,
    queryFn: ({ signal }) => consultarCuentasDeCliente(clienteId, signal),
  });
}
