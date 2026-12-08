'use client';

import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Pagina } from '@/compartido/contrato/comun';
import type { Pago } from '@/compartido/contrato/pagos';
import { consultarCompra } from '../api/historial';
import { CLAVE_HISTORIAL, VIGENCIA_HISTORIAL_MS } from './useHistorial';

/** Si la compra ya vino en alguna página del historial, se pinta con eso mientras llega la consulta. */
function desdeElHistorial(cliente: QueryClient, id: number): Pago | undefined {
  for (const [, pagina] of cliente.getQueriesData<Pagina<Pago>>({ queryKey: [...CLAVE_HISTORIAL, 'lista'] })) {
    const pago = pagina?.contenido.find((candidato) => candidato.id === id);
    if (pago) {
      return pago;
    }
  }
  return undefined;
}

export function useCompraDelHistorial(id: number) {
  const cliente = useQueryClient();
  // Tipos explícitos: con placeholderData como función, TypeScript no infiere el tipo de los datos.
  return useQuery<Pago | null, Error, Pago | null, readonly ['historial', 'compra', number]>({
    queryKey: [...CLAVE_HISTORIAL, 'compra', id] as const,
    queryFn: ({ signal }) => consultarCompra(id, signal),
    staleTime: VIGENCIA_HISTORIAL_MS,
    placeholderData: () => desdeElHistorial(cliente, id),
  });
}
