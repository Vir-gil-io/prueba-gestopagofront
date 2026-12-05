'use client';

import type { Movimiento } from '@/compartido/contrato/cuentas';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { formatearMonto } from '@/compartido/formato/montos';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { useMovimientos } from '../hooks/useMovimientos';
import { NOMBRE_MOVIMIENTO } from './formato';
import estilos from './Ejecutivo.module.css';

/** Un cargo resta (signo menos tipográfico); un abono o un reintegro suman. */
function montoConSigno(movimiento: Movimiento): string {
  const signo = movimiento.tipo === 'CARGO' ? '−' : '+';
  return `${signo}${formatearMonto(movimiento.monto)}`;
}

/** Los últimos 10 movimientos de una cuenta, del más reciente al más antiguo. */
export function MovimientosCuenta({ numeroCuenta }: { numeroCuenta: string }) {
  const consulta = useMovimientos(numeroCuenta);

  if (consulta.isPending) {
    return <Esqueleto lineas={3} />;
  }
  if (consulta.isError) {
    return (
      <div className={estilos.fallaCompacta}>
        <Aviso tono="error">No pudimos cargar los movimientos de esta cuenta.</Aviso>
        <Boton variante="secundario" onClick={() => void consulta.refetch()}>
          Reintentar
        </Boton>
      </div>
    );
  }
  if (consulta.data.length === 0) {
    return <p className={estilos.nota}>Esta cuenta aún no tiene movimientos.</p>;
  }
  return (
    <table className={`${estilos.tabla} ${estilos.apilable} ${estilos.tablaMovimientos}`}>
      <caption className={estilos.leyendaTabla}>Últimos movimientos</caption>
      <thead>
        <tr>
          <th scope="col">Fecha</th>
          <th scope="col">Movimiento</th>
          <th scope="col">Concepto</th>
          <th scope="col" className={estilos.numero}>
            Monto
          </th>
          <th scope="col" className={estilos.numero}>
            Saldo
          </th>
        </tr>
      </thead>
      <tbody>
        {consulta.data.map((movimiento) => (
          <tr key={movimiento.id}>
            <td data-etiqueta="Fecha">
              <time dateTime={movimiento.fecha}>{formatearFechaHora(movimiento.fecha)}</time>
            </td>
            <td data-etiqueta="Movimiento">{NOMBRE_MOVIMIENTO[movimiento.tipo]}</td>
            <td data-etiqueta="Concepto">{movimiento.concepto ?? '—'}</td>
            <td
              data-etiqueta="Monto"
              className={`${estilos.numero} ${movimiento.tipo === 'CARGO' ? estilos.negativo : estilos.positivo}`}
            >
              {montoConSigno(movimiento)}
            </td>
            <td data-etiqueta="Saldo" className={estilos.numero}>
              {formatearMonto(movimiento.saldoResultante)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
