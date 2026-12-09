'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Cliente } from '@/compartido/contrato/clientes';
import { sesionTerminada } from '@/compartido/http/ErrorApi';
import { consultarCuentasDeCliente, reactivarCliente, reactivarCuenta } from '../api/ejecutivo';
import { CLAVE_EJECUTIVO } from './claves';

export interface ResultadoReactivacion {
  cliente: Cliente;
  reactivadas: number;
  /** Cuentas que siguen inactivas; `null` si no pudimos ni consultarlas. */
  pendientes: string[] | null;
}

/**
 * Reactiva al cliente y después sus cuentas INACTIVA (las que dejó así la baja). Las bloqueadas y las canceladas no
 * se tocan. Una cuenta que falla no deshace lo demás: se reporta como pendiente.
 */
export function useReactivacionCliente(clienteId: number) {
  const consultas = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<ResultadoReactivacion> => {
      const cliente = await reactivarCliente(clienteId);
      let inactivas: string[];
      try {
        const cuentas = await consultarCuentasDeCliente(clienteId);
        inactivas = cuentas.filter((cuenta) => cuenta.estatus === 'INACTIVA').map((cuenta) => cuenta.numeroCuenta);
      } catch (error) {
        if (sesionTerminada(error)) {
          throw error;
        }
        return { cliente, reactivadas: 0, pendientes: null };
      }
      const pendientes: string[] = [];
      for (const numeroCuenta of inactivas) {
        try {
          await reactivarCuenta(numeroCuenta);
        } catch (error) {
          if (sesionTerminada(error)) {
            throw error;
          }
          pendientes.push(numeroCuenta);
        }
      }
      return { cliente, reactivadas: inactivas.length - pendientes.length, pendientes };
    },
    onSuccess: ({ cliente }) => {
      consultas.setQueryData([...CLAVE_EJECUTIVO, 'cliente', clienteId], cliente);
    },
    onSettled: () =>
      consultas.invalidateQueries({
        queryKey: CLAVE_EJECUTIVO,
        predicate: (consulta) => !(consulta.queryKey[1] === 'cliente' && consulta.queryKey[2] === clienteId),
      }),
  });
}
