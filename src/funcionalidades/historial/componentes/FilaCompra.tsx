import Link from 'next/link';
import type { Pago } from '@/compartido/contrato/pagos';
import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { formatearMonto } from '@/compartido/formato/montos';
import { LogoServicio } from '@/compartido/ui/LogoServicio';
import estilos from './Historial.module.css';

/**
 * Una compra de la lista: servicio, producto, fecha y hora, importe total, autorización y los últimos 4 del
 * teléfono o la referencia (el dato completo solo está en el detalle).
 */
export function FilaCompra({ pago }: { pago: Pago }) {
  const servicio = pago.servicio ?? `Servicio ${pago.idServicio}`;
  const dato = pago.telefono
    ? { etiqueta: 'Teléfono', valor: enmascararFinal(pago.telefono) }
    : pago.referencia
      ? { etiqueta: 'Referencia', valor: enmascararFinal(pago.referencia) }
      : null;

  // Sin precarga: el detalle ya se pinta al instante con los datos de esta página.
  return (
    <li className={estilos.fila}>
      <Link href={`/historial/${pago.id}`} className={estilos.cuerpoFila} prefetch={false}>
        <LogoServicio nombre={servicio} url={null} tamano={40} />
        <span className={estilos.textos}>
          <span className={estilos.servicio}>{servicio}</span>
          {pago.producto && <span className={estilos.producto}>{pago.producto}</span>}
          <time className={estilos.fecha} dateTime={pago.fechaCreacion}>
            {formatearFechaHora(pago.fechaCreacion)}
          </time>
        </span>
        <span className={estilos.importe}>{formatearMonto(pago.total)}</span>
        <svg className={estilos.flecha} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {(dato || pago.numeroAutorizacion) && (
          <span className={estilos.pares}>
            {dato && (
              <span className={estilos.par}>
                <span className={estilos.etiqueta}>{dato.etiqueta}</span> <span className={estilos.dato}>{dato.valor}</span>
              </span>
            )}
            {pago.numeroAutorizacion && (
              <span className={estilos.par}>
                <span className={estilos.etiqueta}>Autorización</span>{' '}
                <span className={estilos.dato}>{pago.numeroAutorizacion}</span>
              </span>
            )}
          </span>
        )}
      </Link>
    </li>
  );
}
