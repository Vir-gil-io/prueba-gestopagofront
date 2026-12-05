'use client';

import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { consultarCatalogo, type CriterioConsulta } from '../api/catalogo';

/** El catálogo cambia solo al importar o sincronizar: 10 minutos sin volver a pedir la misma página. */
export const VIGENCIA_CATALOGO_MS = 10 * 60_000;

export const CLAVE_CATALOGO = ['catalogo'] as const;

export function consultaCatalogo(criterio: CriterioConsulta) {
  return queryOptions({
    queryKey: [...CLAVE_CATALOGO, criterio] as const,
    queryFn: ({ signal }) => consultarCatalogo(criterio, signal),
    staleTime: VIGENCIA_CATALOGO_MS,
  });
}

/** Mientras llega otra página o búsqueda se sigue mostrando la anterior (sin parpadeo). */
export function useCatalogo(criterio: CriterioConsulta) {
  return useQuery({ ...consultaCatalogo(criterio), placeholderData: keepPreviousData });
}
