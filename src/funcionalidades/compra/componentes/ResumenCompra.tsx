'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Servicio } from '@/compartido/contrato/catalogo';
import type { Cuenta } from '@/compartido/contrato/cuentas';
import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { aCentavos, formatearMonto, sumarMontos } from '@/compartido/formato/montos';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { LogoServicio } from '@/compartido/ui/LogoServicio';
import { consultarServicio } from '../../catalogo/api/catalogo';
import { importes, nombreDeProducto } from '../../catalogo/esquemas/compra';
import { guardarSeleccion, useSeleccionGuardada, type SeleccionCompra } from '../../catalogo/seleccion';
import { useCuentaPrincipal } from '../../cuentas/hooks/useCuentaPrincipal';
import { filasSeleccion } from '../comprobante';
import { useCompra } from '../hooks/useCompra';
import { EstadoEnvio } from './EstadoEnvio';
import estilos from './Compra.module.css';

type Revision = { tipo: 'vigente'; seleccion: SeleccionCompra; cambio: boolean } | { tipo: 'no_disponible' };

/** Compara lo guardado con el catálogo de este momento: Spring cobra con el catálogo, no con lo que se mostró. */
function revisarPrecio(seleccion: SeleccionCompra, servicio: Servicio): Revision {
  const producto = servicio.productos.find((candidato) => candidato.idProducto === seleccion.idProducto);
  if (!servicio.disponible || !producto) {
    return { tipo: 'no_disponible' };
  }
  const actuales = importes(servicio, producto, seleccion.tipoFront === 2 ? seleccion.monto : null);
  const cambio =
    aCentavos(actuales.monto) !== aCentavos(seleccion.monto) ||
    aCentavos(actuales.comision) !== aCentavos(seleccion.comision) ||
    aCentavos(actuales.total) !== aCentavos(seleccion.total);
  return {
    tipo: 'vigente',
    cambio,
    seleccion: cambio ? { ...seleccion, ...actuales, producto: nombreDeProducto(servicio, producto) } : seleccion,
  };
}

function Confirmacion({ seleccion, cuenta }: { seleccion: SeleccionCompra; cuenta: Cuenta }) {
  const [totalAlAbrir] = useState(seleccion.total);
  // staleTime 0: siempre se consulta el precio al abrir la confirmación, aunque el detalle esté en caché.
  const vigente = useQuery({
    queryKey: ['servicio', seleccion.idServicio] as const,
    queryFn: ({ signal }) => consultarServicio(seleccion.idServicio, signal),
    staleTime: 0,
  });
  const revision = useMemo(
    () => (vigente.isFetchedAfterMount && vigente.data ? revisarPrecio(seleccion, vigente.data) : null),
    [vigente.isFetchedAfterMount, vigente.data, seleccion],
  );
  const efectiva = revision?.tipo === 'vigente' ? revision.seleccion : seleccion;
  const nuevaGuardada = revision?.tipo === 'vigente' && revision.cambio ? JSON.stringify(revision.seleccion) : null;

  // El precio nuevo se guarda: si la página se recarga, la confirmación y la clave usan los datos vigentes.
  useEffect(() => {
    if (nuevaGuardada) {
      guardarSeleccion(JSON.parse(nuevaGuardada) as SeleccionCompra);
    }
  }, [nuevaGuardada]);

  const { estado, pagar, reintentar } = useCompra(efectiva, cuenta);
  const saldoDespues = sumarMontos(cuenta.saldo, -efectiva.total);
  const alcanza = aCentavos(cuenta.saldo) >= aCentavos(efectiva.total);
  const precioCambio = aCentavos(efectiva.total) !== aCentavos(totalAlAbrir);
  const enEspera = estado.tipo === 'lista' || estado.tipo === 'enviando';
  const puedePagar = estado.tipo === 'lista' && revision?.tipo === 'vigente' && alcanza;

  return (
    <>
      {precioCambio && (
        <Aviso tono="pendiente" titulo={`El precio cambió: ahora es ${formatearMonto(efectiva.total)}.`}>
          Revisa el total antes de pagar.
        </Aviso>
      )}

      <section className={estilos.resumen} aria-label="Resumen de la compra">
        <header className={estilos.cabeceraResumen}>
          <LogoServicio nombre={efectiva.servicio} url={efectiva.urlLogo ?? ''} tamano={48} />
          <p className={estilos.nombreServicio}>{efectiva.servicio}</p>
        </header>
        <dl className={estilos.filas}>
          {filasSeleccion(efectiva).map((fila) => (
            <div key={fila.etiqueta} className={fila.etiqueta === 'Total' ? `${estilos.fila} ${estilos.total}` : estilos.fila}>
              <dt>{fila.etiqueta}</dt>
              <dd className={fila.datos ? estilos.datos : undefined}>{fila.valor}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={estilos.cargo} aria-label="Cuenta de cargo">
        <p className={estilos.cuentaCargo}>Cuenta {enmascararFinal(cuenta.numeroCuenta)}</p>
        <dl className={estilos.saldos}>
          <div>
            <dt>Saldo actual</dt>
            <dd className={estilos.datos}>{formatearMonto(cuenta.saldo)}</dd>
          </div>
          <div>
            <dt>Saldo después de la compra</dt>
            <dd className={estilos.datos}>{alcanza ? formatearMonto(saldoDespues) : '—'}</dd>
          </div>
        </dl>
      </section>

      {!alcanza && enEspera && <Aviso tono="error">Tu saldo no alcanza para esta compra.</Aviso>}
      {revision?.tipo === 'no_disponible' && enEspera && (
        <Aviso tono="error">Este servicio o monto ya no está disponible. Elige otro en el catálogo.</Aviso>
      )}
      {vigente.isError && enEspera && (
        <EstadoError
          mensaje={
            vigente.error instanceof ErrorApi ? vigente.error.message : 'No pudimos confirmar el precio. Inténtalo de nuevo.'
          }
          onReintentar={() => void vigente.refetch()}
        />
      )}

      {enEspera && (
        <div className={estilos.pagar}>
          <Boton onClick={pagar} disabled={!puedePagar} cargando={estado.tipo === 'enviando'}>
            Pagar {formatearMonto(efectiva.total)}
          </Boton>
          {estado.tipo === 'lista' && (
            <Link className={estilos.enlaceSecundario} href={`/catalogo/${efectiva.idServicio}`}>
              Cambiar datos
            </Link>
          )}
          {estado.tipo === 'lista' && !revision && !vigente.isError && (
            <p className={estilos.nota}>Revisando el precio vigente…</p>
          )}
        </div>
      )}
      <EstadoEnvio estado={estado} onReintentar={reintentar} />
    </>
  );
}

/**
 * /compra/confirmacion: lo que se va a pagar, con qué cuenta y cuánto queda. Sin selección guardada (por ejemplo,
 * al abrir la dirección directamente) regresa al catálogo.
 */
export function ResumenCompra() {
  const router = useRouter();
  const seleccion = useSeleccionGuardada();
  const cuenta = useCuentaPrincipal();

  useEffect(() => {
    if (seleccion === null) {
      router.replace('/catalogo');
    }
  }, [seleccion, router]);

  let cuerpo;
  if (!seleccion || cuenta.isPending) {
    cuerpo = <Esqueleto lineas={6} />;
  } else if (cuenta.isError) {
    cuerpo = <EstadoError mensaje="No pudimos consultar tu cuenta. Inténtalo de nuevo." onReintentar={() => void cuenta.refetch()} />;
  } else if (!cuenta.data) {
    cuerpo = <Aviso tono="error">Tu cuenta no está activa. Comunícate con tu ejecutivo.</Aviso>;
  } else {
    cuerpo = <Confirmacion seleccion={seleccion} cuenta={cuenta.data} />;
  }

  return (
    <div className={estilos.hoja}>
      <h1 className={estilos.titulo}>Confirma tu compra</h1>
      <p className={estilos.bajada}>Revisa los datos antes de pagar: un pago aplicado no se puede cancelar.</p>
      {cuerpo}
    </div>
  );
}
