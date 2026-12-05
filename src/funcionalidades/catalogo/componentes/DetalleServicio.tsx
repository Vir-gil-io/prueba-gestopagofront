'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';
import type { Servicio } from '@/compartido/contrato/catalogo';
import { aCentavos, formatearMonto } from '@/compartido/formato/montos';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo, MensajeError } from '@/compartido/ui/Campo';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { LogoServicio } from '@/compartido/ui/LogoServicio';
import { Monto } from '@/compartido/ui/Monto';
import { useCuentaPrincipal } from '@/funcionalidades/cuentas/hooks/useCuentaPrincipal';
import {
  aSeleccion,
  esquemaCompra,
  importes,
  valoresIniciales,
  type DatosCompra,
  type ValoresCompra,
} from '../esquemas/compra';
import { useDetalleServicio } from '../hooks/useDetalleServicio';
import { guardarSeleccion, leerSeleccion } from '../seleccion';
import { CampoDatoPago } from './CampoDatoPago';
import { SelectorMonto } from './SelectorMonto';
import estilos from './Catalogo.module.css';

const MENSAJE_SIN_CUENTA = 'Tu cuenta no está activa. Comunícate con tu ejecutivo.';

function VolverAlCatalogo({ className }: { className?: string }) {
  return (
    <Link href="/catalogo" className={className}>
      Volver al catálogo
    </Link>
  );
}

/** Monto, comisión y total de un pago de servicio, recalculados mientras se escribe. */
function DesgloseServicio({ servicio }: { servicio: Servicio }) {
  const [idProducto, montoEscrito] = useWatch<ValoresCompra, ['idProducto', 'monto']>({ name: ['idProducto', 'monto'] });
  const producto =
    servicio.productos.find((candidato) => String(candidato.idProducto) === idProducto) ??
    (servicio.productos.length === 1 ? servicio.productos[0] : undefined);
  const limpio = montoEscrito.replace(/[\s,$]/g, '');
  const monto = /^\d{1,10}(\.\d{1,2})?$/.test(limpio) && Number(limpio) > 0 ? Number(limpio) : null;
  const cuentas = producto ? importes(servicio, producto, monto) : null;

  return (
    <dl className={estilos.desglose}>
      <div>
        <dt>Monto</dt>
        <dd>{monto === null ? '—' : <Monto valor={monto} />}</dd>
      </div>
      <div>
        <dt>Comisión</dt>
        <dd>{cuentas ? <Monto valor={cuentas.comision} /> : '—'}</dd>
      </div>
      <div className={estilos.total}>
        <dt>Total</dt>
        <dd>{cuentas && monto !== null ? <Monto valor={cuentas.total} tamano="grande" /> : '—'}</dd>
      </div>
    </dl>
  );
}

function FormularioCompra({ servicio }: { servicio: Servicio }) {
  const router = useRouter();
  const cuenta = useCuentaPrincipal();
  const [faltaSaldo, setFaltaSaldo] = useState<string | null>(null);
  const formulario = useForm<ValoresCompra, unknown, DatosCompra>({
    resolver: zodResolver(esquemaCompra(servicio)),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    // Si se regresa de la confirmación, el formulario conserva lo que se capturó.
    defaultValues: valoresIniciales(servicio, leerSeleccion()),
  });
  const pagoServicio = servicio.tipoFront === 2;
  const sinCuenta = cuenta.isSuccess && cuenta.data === null;

  const continuar = (datos: DatosCompra) => {
    const seleccion = aSeleccion(servicio, datos);
    if (!seleccion) {
      return;
    }
    // Spring vuelve a revisar el saldo al pagar; aquí solo se avisa antes, con el saldo que ya se conoce.
    const saldo = cuenta.data?.saldo;
    if (saldo !== undefined && aCentavos(seleccion.total) > aCentavos(saldo)) {
      setFaltaSaldo(`Tu saldo de ${formatearMonto(saldo)} no alcanza para pagar ${formatearMonto(seleccion.total)}.`);
      return;
    }
    setFaltaSaldo(null);
    guardarSeleccion(seleccion);
    router.push('/compra/confirmacion');
  };

  return (
    <FormProvider {...formulario}>
      <form className={estilos.formulario} noValidate onSubmit={formulario.handleSubmit(continuar)}>
        {(!pagoServicio || servicio.productos.length > 1) && <SelectorMonto servicio={servicio} />}
        {pagoServicio && (
          <Campo
            id="monto"
            etiqueta="Monto a pagar"
            ayuda="El importe de tu recibo, sin la comisión."
            error={formulario.formState.errors.monto?.message}
          >
            <input {...formulario.register('monto')} inputMode="decimal" autoComplete="off" className={estilos.dato} />
          </Campo>
        )}
        <CampoDatoPago datoPago={servicio.datoPago} />
        {pagoServicio && <DesgloseServicio servicio={servicio} />}

        {sinCuenta && <Aviso tono="pendiente">{MENSAJE_SIN_CUENTA}</Aviso>}
        {faltaSaldo && (
          <div role="alert">
            <MensajeError>{faltaSaldo}</MensajeError>
          </div>
        )}
        <div className={estilos.accionesDetalle}>
          <Boton type="submit" disabled={sinCuenta}>
            Continuar
          </Boton>
          <p className={estilos.siguientePaso}>Antes de pagar revisarás el resumen.</p>
        </div>
      </form>
    </FormProvider>
  );
}

/** Detalle de un servicio: qué es, qué pide y el formulario para elegir monto y dato antes de confirmar. */
export function DetalleServicio({ idServicio }: { idServicio: number }) {
  const detalle = useDetalleServicio(idServicio);

  if (detalle.isPending) {
    return (
      <article className={estilos.hojaDetalle}>
        <Esqueleto lineas={4} />
      </article>
    );
  }

  if (detalle.isError) {
    const noExiste = detalle.error instanceof ErrorApi && detalle.error.status === 404;
    return (
      <article className={estilos.hojaDetalle}>
        {noExiste ? (
          <EstadoVacio
            titulo="No encontramos este servicio."
            descripcion="Puede que ya no esté en el catálogo. Búscalo de nuevo."
            accion={<VolverAlCatalogo className={estilos.enlaceAccion} />}
          />
        ) : (
          <EstadoError mensaje={detalle.error.message} onReintentar={() => void detalle.refetch()} />
        )}
      </article>
    );
  }

  const servicio = detalle.data;
  const comprable = servicio.disponible && (servicio.tipoFront === 1 || servicio.tipoFront === 2);

  return (
    <article className={estilos.hojaDetalle} aria-labelledby="titulo-servicio">
      <VolverAlCatalogo className={estilos.volver} />
      <header className={estilos.cabeceraDetalle}>
        <LogoServicio nombre={servicio.servicio} url={servicio.urlLogo} tamano={64} />
        <div>
          <p className={estilos.grupoServicio}>{servicio.grupoNombre}</p>
          <h1 id="titulo-servicio" className={estilos.tituloServicio}>
            {servicio.servicio}
          </h1>
        </div>
      </header>
      <p className={estilos.descripcionServicio}>{servicio.descripcion}</p>
      {servicio.legend && (
        <details className={estilos.leyenda}>
          <summary>Información del proveedor</summary>
          <p>{servicio.legend}</p>
        </details>
      )}
      {comprable ? (
        <FormularioCompra key={servicio.idServicio} servicio={servicio} />
      ) : (
        <Aviso tono="info">Este servicio no está disponible para compra por ahora.</Aviso>
      )}
    </article>
  );
}
