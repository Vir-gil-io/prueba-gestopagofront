'use client';

import { queryOptions, useQuery, type UseQueryResult } from '@tanstack/react-query';
import type { Pagina } from '@/compartido/contrato/comun';
import type { Cuenta } from '@/compartido/contrato/cuentas';
import { pedir } from '@/compartido/http/api';

/** Todas las consultas de cuentas empiezan con esta clave: una compra la invalida para refrescar el saldo. */
export const CLAVE_CUENTAS = ['cuentas'] as const;

export const consultaCuentaPrincipal = queryOptions({
  queryKey: [...CLAVE_CUENTAS, 'principal'] as const,
  queryFn: async ({ signal }) => {
    // Spring solo devuelve las cuentas del cliente autenticado.
    const pagina = await pedir<Pagina<Cuenta>>('/api/cuentas/consulta', {}, { signal });
    return pagina.contenido.find((cuenta) => cuenta.estatus === 'ACTIVA') ?? null;
  },
});

/** La primera cuenta ACTIVA del cliente, o `null` si no tiene una (no puede pagar). */
export function useCuentaPrincipal(): UseQueryResult<Cuenta | null> {
  return useQuery(consultaCuentaPrincipal);
}
