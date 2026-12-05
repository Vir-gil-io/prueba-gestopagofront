'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Servicio } from '@/compartido/contrato/catalogo';
import type { Pagina } from '@/compartido/contrato/comun';
import { consultarServicio } from '../api/catalogo';
import { CLAVE_CATALOGO, VIGENCIA_CATALOGO_MS } from './useCatalogo';

/** Si el servicio ya vino en alguna página del catálogo, se pinta con eso mientras llega el detalle. */
function desdeElCatalogo(cliente: QueryClient, idServicio: number): Servicio | undefined {
  for (const [, pagina] of cliente.getQueriesData<Pagina<Servicio>>({ queryKey: CLAVE_CATALOGO })) {
    const servicio = pagina?.contenido.find((candidato) => candidato.idServicio === idServicio);
    if (servicio) {
      return servicio;
    }
  }
  return undefined;
}

export function useDetalleServicio(idServicio: number) {
  const cliente = useQueryClient();
  // Tipos explícitos: con placeholderData como función, TypeScript no infiere el tipo de los datos.
  return useQuery<Servicio, Error, Servicio, readonly ['servicio', number]>({
    queryKey: ['servicio', idServicio] as const,
    queryFn: ({ signal }) => consultarServicio(idServicio, signal),
    staleTime: VIGENCIA_CATALOGO_MS,
    placeholderData: () => desdeElCatalogo(cliente, idServicio),
  });
}
