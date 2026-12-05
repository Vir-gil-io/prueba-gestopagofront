'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { consultarHistorial } from '../api/historial';

export const CLAVE_HISTORIAL = ['historial'] as const;

/** Una compra aplicada no cambia y el historial solo crece al comprar (la compra invalida estas consultas). */
export const VIGENCIA_HISTORIAL_MS = 60_000;

/** Mientras llega otra página se sigue mostrando la anterior (sin parpadeo). */
export function useHistorial(pagina: number) {
  return useQuery({
    queryKey: [...CLAVE_HISTORIAL, 'lista', pagina] as const,
    queryFn: ({ signal }) => consultarHistorial(pagina, signal),
    staleTime: VIGENCIA_HISTORIAL_MS,
    placeholderData: keepPreviousData,
  });
}
