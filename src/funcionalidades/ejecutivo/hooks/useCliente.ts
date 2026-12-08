'use client';

import { useQuery } from '@tanstack/react-query';
import { consultarCliente } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

export function useCliente(id: number) {
  return useQuery({
    queryKey: [...CLAVE_EJECUTIVO, 'cliente', id] as const,
    queryFn: ({ signal }) => consultarCliente(id, signal),
  });
}
