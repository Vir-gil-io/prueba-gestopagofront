'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import type { Cuenta } from '@/compartido/contrato/cuentas';
import { aCentavos } from '@/compartido/formato/montos';
import { reintentarConsulta } from '@/compartido/http/clienteConsultas';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { claveVigente, descartarClave, marcarEnCurso } from '@/compartido/idempotencia';
import { saliendoDeLaSesion } from '@/compartido/navegacion';
import type { SeleccionCompra } from '../../catalogo/seleccion';
import { CLAVE_CUENTAS } from '../../cuentas/hooks/useCuentaPrincipal';
import { CLAVE_HISTORIAL } from '../../historial/hooks/useHistorial';
import { enviarPago, pagoPorClave, type SolicitudPago } from '../api/pagos';
import { esFinal, transicion, type EstadoCompra } from '../maquina';
import { guardarResultado } from '../resultado';

export const ESPACIO_COMPRA = 'compra';

/** Espera antes de la segunda consulta por la clave, cuando la primera no encontró el pago. */
export const ESPERA_SEGUNDA_REVISION_MS = 10_000;

/** Lo que identifica la operación: mismos datos, misma clave; cualquier cambio, otra clave. */
export function firmaCompra(seleccion: SeleccionCompra, numeroCuenta: string): string {
  return JSON.stringify([
    numeroCuenta,
    seleccion.idServicio,
    seleccion.idProducto,
    aCentavos(seleccion.monto),
    seleccion.referencia,
    seleccion.telefono,
  ]);
}

function solicitud(seleccion: SeleccionCompra, numeroCuenta: string, claveIdempotencia: string): SolicitudPago {
  return {
    claveIdempotencia,
    numeroCuenta,
    idServicio: seleccion.idServicio,
    idProducto: seleccion.idProducto,
    monto: seleccion.monto,
    ...(seleccion.referencia ? { referencia: seleccion.referencia } : {}),
    ...(seleccion.telefono ? { telefono: seleccion.telefono } : {}),
  };
}

/** Un error que no vino del BFF se trata como error del servidor: se verifica, nunca se reenvía. */
function comoErrorApi(error: unknown): ErrorApi {
  return error instanceof ErrorApi ? error : new ErrorApi(500, 'ERROR_INESPERADO', 'Ocurrió un error inesperado.');
}

const enCurso = (estado: EstadoCompra) => estado.tipo === 'enviando' || estado.tipo === 'verificando';

/**
 * La compra de una selección con una cuenta. Garantías:
 * - un solo envío por intento (la máquina ignora un segundo "Pagar" y el envío sale de un efecto, no del clic);
 * - la clave se reutiliza mientras los datos sean los mismos, también tras recargar la página;
 * - si la página se recargó a media compra, primero se verifica por la clave y nunca se reenvía sin verificar;
 * - sin red, la verificación espera a que vuelva.
 */
export function useCompra(seleccion: SeleccionCompra, cuenta: Cuenta) {
  const router = useRouter();
  const cliente = useQueryClient();
  const firma = firmaCompra(seleccion, cuenta.numeroCuenta);
  const [inicio] = useState(() => claveVigente(ESPACIO_COMPRA, firma));
  const [estado, despachar] = useReducer(
    transicion,
    inicio.enCurso ? { tipo: 'verificando', causa: 'RECARGA' } : { tipo: 'lista' },
  );
  const claveEnviada = useRef(inicio.clave);
  const envioDe = useRef<number | null>(null);
  const atendido = useRef<EstadoCompra | null>(null);
  const { mutate: enviar } = useMutation({ mutationFn: enviarPago, meta: { silenciarAvisoLento: true } });

  // Envío: una vez por cada entrada a "enviando" (Pagar o Reintentar).
  useEffect(() => {
    if (estado.tipo !== 'enviando' || envioDe.current === estado.desde) {
      return;
    }
    envioDe.current = estado.desde;
    const { clave } = claveVigente(ESPACIO_COMPRA, firma);
    claveEnviada.current = clave;
    marcarEnCurso(ESPACIO_COMPRA);
    enviar(solicitud(seleccion, cuenta.numeroCuenta, clave), {
      onSuccess: (pago) => despachar({ tipo: 'RESPUESTA', pago }),
      onError: (error) => despachar({ tipo: 'ERROR', error: comoErrorApi(error) }),
    });
  }, [estado, firma, seleccion, cuenta.numeroCuenta, enviar]);

  // Verificación por la clave: tras tiempo agotado, error del servidor, falta de red o una recarga.
  useEffect(() => {
    if (estado.tipo !== 'verificando') {
      return undefined;
    }
    let cancelado = false;
    const clave = claveEnviada.current;
    const verificar = () => {
      cliente
        .fetchQuery({
          queryKey: ['pagos', 'clave', clave],
          queryFn: ({ signal }) => pagoPorClave(clave, signal),
          staleTime: 0,
          gcTime: 0,
          retry: reintentarConsulta,
          meta: { silenciarAvisoLento: true },
        })
        .then((pago) => {
          if (!cancelado) {
            despachar({ tipo: 'VERIFICADO', pago });
          }
        })
        .catch((error: unknown) => {
          if (!cancelado && !sesionTerminada(error)) {
            despachar({ tipo: 'VERIFICACION_FALLIDA' });
          }
        });
    };
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const comenzar = () => {
      if (estado.segundaRevision) {
        temporizador = setTimeout(verificar, ESPERA_SEGUNDA_REVISION_MS);
      } else {
        verificar();
      }
    };
    if (!navigator.onLine) {
      window.addEventListener('online', comenzar, { once: true });
      return () => {
        cancelado = true;
        clearTimeout(temporizador);
        window.removeEventListener('online', comenzar);
      };
    }
    comenzar();
    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [estado, cliente]);

  // Estados finales: se descarta la clave y, si hubo resultado del proveedor, se muestra en su pantalla.
  useEffect(() => {
    if (!esFinal(estado) || atendido.current === estado) {
      return;
    }
    atendido.current = estado;
    descartarClave(ESPACIO_COMPRA);
    // El saldo y el historial pudieron cambiar: la siguiente vez que se vean, se consultan de nuevo.
    void cliente.invalidateQueries({ queryKey: CLAVE_CUENTAS });
    void cliente.invalidateQueries({ queryKey: CLAVE_HISTORIAL });
    if (estado.tipo === 'aplicada' || estado.tipo === 'pendiente' || estado.tipo === 'rechazada') {
      guardarResultado({
        estado: estado.tipo,
        mensaje: estado.tipo === 'rechazada' ? estado.mensaje : null,
        pago: estado.pago,
        seleccion,
      });
      router.replace('/compra/resultado');
    }
  }, [estado, cliente, router, seleccion]);

  // Cerrar o recargar la pestaña mientras se procesa pide confirmación al navegador.
  const procesando = enCurso(estado);
  useEffect(() => {
    if (!procesando) {
      return undefined;
    }
    const avisar = (evento: BeforeUnloadEvent) => {
      if (saliendoDeLaSesion()) {
        return;
      }
      evento.preventDefault();
      // Chrome y Edge anteriores a la 119 solo preguntan si returnValue tiene un valor (lo que recomienda MDN).
      evento.returnValue = true;
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [procesando]);

  const pagar = useCallback(() => despachar({ tipo: 'PAGAR', ahora: Date.now() }), []);
  const reintentar = useCallback(() => despachar({ tipo: 'REINTENTAR', ahora: Date.now() }), []);

  return { estado, pagar, reintentar };
}
