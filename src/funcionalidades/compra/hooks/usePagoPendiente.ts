'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { Pago } from '@/compartido/contrato/pagos';
import { sesionTerminada } from '@/compartido/http/ErrorApi';
import { verificarPago } from '../api/pagos';

/** Esperas antes de cada consulta: 5, 10, 20, 40 y 45 s (2 minutos en total). */
export const ESPERAS_VERIFICACION_MS = [5_000, 10_000, 20_000, 40_000, 45_000] as const;

function esFinal(pago: Pago): boolean {
  return pago.estatus === 'APLICADO' || pago.estatus === 'RECHAZADO';
}

/**
 * Sigue un pago pendiente con espera creciente hasta que se aplique o se rechace. Devuelve la última versión
 * conocida del pago (`null` hasta la primera respuesta). Una falla de red no detiene el seguimiento; una sesión
 * vencida sí (el manejador global lleva al ingreso).
 */
export function usePagoPendiente(id: number | null): Pago | null {
  const cliente = useQueryClient();
  const [pago, setPago] = useState<Pago | null>(null);

  useEffect(() => {
    if (id === null) {
      return undefined;
    }
    let cancelado = false;
    let temporizador: ReturnType<typeof setTimeout> | undefined;

    const programar = (intento: number) => {
      const espera = ESPERAS_VERIFICACION_MS[intento];
      if (espera === undefined) {
        return;
      }
      temporizador = setTimeout(() => {
        cliente
          .fetchQuery({
            queryKey: ['pagos', 'verificacion', id, intento],
            queryFn: ({ signal }) => verificarPago(id, signal),
            staleTime: 0,
            gcTime: 0,
            retry: false,
            meta: { silenciarAvisoLento: true },
          })
          .then((actual) => {
            if (cancelado) {
              return;
            }
            setPago(actual);
            if (!esFinal(actual)) {
              programar(intento + 1);
            }
          })
          .catch((error: unknown) => {
            if (!cancelado && !sesionTerminada(error)) {
              programar(intento + 1);
            }
          });
      }, espera);
    };

    programar(0);
    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [id, cliente]);

  return pago;
}
