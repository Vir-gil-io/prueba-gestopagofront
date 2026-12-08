'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { consultarAbonos } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

export function useAbonos(pagina: number) {
  return useQuery({
    queryKey: [...CLAVE_EJECUTIVO, 'abonos', pagina] as const,
    queryFn: ({ signal }) => consultarAbonos(pagina, signal),
    placeholderData: keepPreviousData,
  });
}
