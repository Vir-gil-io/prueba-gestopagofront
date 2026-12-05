'use client';

import Link from 'next/link';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Comprobante } from '@/compartido/ui/Comprobante';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { filasComprobante } from '../../compra/comprobante';
import { useCompraDelHistorial } from '../hooks/useCompraDelHistorial';
import estilos from './Historial.module.css';

/**
 * /historial/[id]: el comprobante de una compra aplicada, con la referencia completa, el PIN y las instrucciones
 * de canje cuando las hay. Una compra que no existe, es de otro cliente o no está aplicada no se muestra.
 */
export function DetalleCompra({ idPago, correoEnmascarado }: { idPago: number; correoEnmascarado: string }) {
  const compra = useCompraDelHistorial(idPago);

  let cuerpo;
  if (compra.isPending) {
    cuerpo = <Esqueleto lineas={8} />;
  } else if (compra.isError) {
    const mensaje =
      compra.error instanceof ErrorApi ? compra.error.message : 'No pudimos cargar esta compra. Inténtalo de nuevo.';
    cuerpo = <EstadoError mensaje={mensaje} onReintentar={() => void compra.refetch()} />;
  } else if (!compra.data) {
    cuerpo = (
      <EstadoVacio
        titulo="No encontramos esta compra en tu historial."
        descripcion="Revisa tu historial: ahí están todas tus compras aplicadas."
        accion={
          <Link className={estilos.enlaceAccion} href="/historial">
            Ver historial
          </Link>
        }
      />
    );
  } else {
    cuerpo = (
      <>
        <p className={estilos.bajada}>Te enviamos el comprobante a {correoEnmascarado}</p>
        <Comprobante estado="APLICADA" filas={filasComprobante(compra.data, { referenciaCompleta: true })} />
      </>
    );
  }

  return (
    <div className={`${estilos.hoja} ${estilos.hojaDetalle}`}>
      <Link className={estilos.volver} href="/historial">
        Volver al historial
      </Link>
      <h1 className={estilos.titulo}>Detalle de la compra</h1>
      {cuerpo}
    </div>
  );
}
