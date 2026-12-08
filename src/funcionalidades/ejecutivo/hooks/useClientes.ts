'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { buscarClientes } from '../api/ejecutivo';
import type { CriteriosClientes } from '../esquemas/busqueda';
import { CLAVE_EJECUTIVO } from './claves';

/** Mientras llega otra página o el resultado de otra búsqueda, la tabla anterior sigue visible y atenuada. */
export function useClientes(criterios: CriteriosClientes, pagina: number) {
  return useQuery({
    queryKey: [...CLAVE_EJECUTIVO, 'clientes', criterios, pagina] as const,
    queryFn: ({ signal }) => buscarClientes(criterios, pagina, signal),
    placeholderData: keepPreviousData,
  });
}
