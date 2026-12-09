'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { darDeBajaCliente } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

/** Da de baja al cliente, pinta la ficha con la respuesta y refresca la lista, las cuentas y los abonos. */
export function useBajaCliente(clienteId: number) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: () => darDeBajaCliente(clienteId),
    onSuccess: async (cliente) => {
      consultas.setQueryData([...CLAVE_EJECUTIVO, 'cliente', clienteId], cliente);
      await consultas.invalidateQueries({
        queryKey: CLAVE_EJECUTIVO,
        predicate: (consulta) => !(consulta.queryKey[1] === 'cliente' && consulta.queryKey[2] === clienteId),
      });
    },
  });
}
