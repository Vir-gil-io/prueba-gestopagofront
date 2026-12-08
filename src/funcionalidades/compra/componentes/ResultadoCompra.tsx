'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { Pago } from '@/compartido/contrato/pagos';
import { Comprobante, type EstadoComprobante } from '@/compartido/ui/Comprobante';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { borrarSeleccion } from '../../catalogo/seleccion';
import { filasComprobante, filasSeleccion, type FilaDatos } from '../comprobante';
import { usePagoPendiente } from '../hooks/usePagoPendiente';
import { MENSAJE_RECHAZO } from '../maquina';
import { guardarResultado, useResultadoGuardado, type ResultadoCompraGuardado } from '../resultado';
import estilos from './Compra.module.css';

const SELLO: Record<ResultadoCompraGuardado['estado'], EstadoComprobante> = {
  aplicada: 'APLICADA',
  rechazada: 'RECHAZADA',
  pendiente: 'EN VERIFICACIÓN',
};

const TITULO: Record<ResultadoCompraGuardado['estado'], string> = {
  aplicada: 'Pago aplicado',
  rechazada: 'Pago rechazado',
  pendiente: 'Pago en verificación',
};

const TEXTO_PENDIENTE =
  'Tu pago está en verificación con el proveedor. Lo verás en tu historial en cuanto se confirme. Tu saldo no se ha reintegrado porque aún no sabemos el resultado.';

/** Si el seguimiento trajo un estatus final, el resultado cambia; si no, se queda como estaba. */
function conSeguimiento(guardado: ResultadoCompraGuardado, actual: Pago | null): ResultadoCompraGuardado {
  if (guardado.estado !== 'pendiente' || !actual) {
    return guardado;
  }
  if (actual.estatus === 'APLICADO') {
    return { ...guardado, estado: 'aplicada', pago: actual, mensaje: null };
  }
  if (actual.estatus === 'RECHAZADO') {
    return { ...guardado, estado: 'rechazada', pago: actual, mensaje: MENSAJE_RECHAZO };
  }
  return { ...guardado, pago: actual };
}

function filas(resultado: ResultadoCompraGuardado): FilaDatos[] {
  if (resultado.pago) {
    return filasComprobante(resultado.pago, { referenciaCompleta: true });
  }
  const seleccion = resultado.seleccion;
  return seleccion ? [{ etiqueta: 'Servicio', valor: seleccion.servicio }, ...filasSeleccion(seleccion)] : [];
}

function Resultado({ guardado, correoEnmascarado }: { guardado: ResultadoCompraGuardado; correoEnmascarado: string }) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const seguido = usePagoPendiente(guardado.estado === 'pendiente' && guardado.pago ? guardado.pago.id : null);
  const resultado = conSeguimiento(guardado, seguido);
  const resuelto = resultado.estado !== guardado.estado ? JSON.stringify(resultado) : null;

  // Al llegar, el foco va al título: el lector de pantalla anuncia el resultado.
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  // Un pendiente que se resolvió se guarda: si la página se recarga, ya se ve el resultado final.
  useEffect(() => {
    if (resuelto) {
      guardarResultado(JSON.parse(resuelto) as ResultadoCompraGuardado);
    }
  }, [resuelto]);

  // El cambio de sello se anuncia una vez, cuando el seguimiento trae el estatus final.
  let anuncio = '';
  if (seguido?.estatus === 'APLICADO') {
    anuncio = 'Tu pago se aplicó.';
  } else if (seguido?.estatus === 'RECHAZADO') {
    anuncio = 'El proveedor rechazó el pago y el importe se reintegró a tu saldo.';
  }

  return (
    <div className={estilos.hojaResultado}>
      <h1 ref={titulo} tabIndex={-1} className={estilos.titulo}>
        {TITULO[resultado.estado]}
      </h1>
      {resultado.estado === 'aplicada' && (
        <p className={estilos.bajada}>Te enviamos el comprobante a {correoEnmascarado}</p>
      )}
      {resultado.estado === 'pendiente' && <p className={estilos.bajada}>{TEXTO_PENDIENTE}</p>}
      {resultado.estado === 'rechazada' && <p className={estilos.bajada}>{resultado.mensaje ?? MENSAJE_RECHAZO}</p>}

      <Comprobante estado={SELLO[resultado.estado]} filas={filas(resultado)} />

      <p className="solo-lectores" role="status">
        {anuncio}
      </p>
      <div className={estilos.acciones}>
        <Link className={estilos.enlacePrincipal} href="/historial">
          Ver historial
        </Link>
        <Link className={estilos.enlaceAccion} href="/catalogo">
          Hacer otra compra
        </Link>
      </div>
    </div>
  );
}

/**
 * /compra/resultado: el comprobante de la compra que se acaba de hacer, con su sello. Un pago pendiente se sigue
 * consultando hasta 2 minutos. Sin resultado guardado (por ejemplo, otra pestaña) lleva al historial.
 */
export function ResultadoCompra({ correoEnmascarado }: { correoEnmascarado: string }) {
  const router = useRouter();
  const guardado = useResultadoGuardado();

  useEffect(() => {
    if (guardado === null) {
      router.replace('/historial');
    }
  }, [guardado, router]);

  // La compra terminó: la selección ya no sirve y "Atrás" no debe ofrecer pagarla otra vez.
  useEffect(() => {
    borrarSeleccion();
  }, []);

  if (!guardado) {
    return <Esqueleto lineas={6} />;
  }
  return <Resultado guardado={guardado} correoEnmascarado={correoEnmascarado} />;
}
