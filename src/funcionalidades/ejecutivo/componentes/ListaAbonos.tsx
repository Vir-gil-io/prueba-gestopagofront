'use client';

import { useRef, useState } from 'react';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { formatearMonto } from '@/compartido/formato/montos';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { Paginador } from '@/compartido/ui/Paginador';
import { useAbonos } from '../hooks/useAbonos';
import estilos from './Ejecutivo.module.css';

/** /ejecutivo/abonos: todos los abonos, del más reciente al más antiguo, 20 por página. */
export function ListaAbonos() {
  const [pagina, setPagina] = useState(0);
  const consulta = useAbonos(pagina);
  const tabla = useRef<HTMLTableElement>(null);

  let cuerpo;
  if (consulta.isPending) {
    cuerpo = <Esqueleto lineas={6} />;
  } else if (consulta.isError) {
    const mensaje =
      consulta.error instanceof ErrorApi ? consulta.error.message : 'No pudimos cargar los abonos. Inténtalo de nuevo.';
    cuerpo = <EstadoError mensaje={mensaje} onReintentar={() => void consulta.refetch()} />;
  } else if (consulta.data.contenido.length === 0) {
    cuerpo = (
      <EstadoVacio
        titulo="Aún no hay abonos."
        descripcion="Cuando abones saldo a una cuenta desde la ficha de un cliente, aparecerá aquí."
      />
    );
  } else {
    const { contenido, totalPaginas } = consulta.data;
    cuerpo = (
      <>
        <table
          ref={tabla}
          tabIndex={-1}
          className={`${estilos.tabla} ${estilos.apilable}`}
          aria-busy={consulta.isPlaceholderData}
        >
          <caption className="solo-lectores">Abonos realizados</caption>
          <thead>
            <tr>
              <th scope="col">Fecha</th>
              <th scope="col">Cuenta</th>
              <th scope="col">Concepto</th>
              <th scope="col" className={estilos.numero}>
                Monto
              </th>
              <th scope="col" className={estilos.numero}>
                Saldo resultante
              </th>
            </tr>
          </thead>
          <tbody>
            {contenido.map((abono) => (
              <tr key={abono.id}>
                <td data-etiqueta="Fecha">
                  <time dateTime={abono.fecha}>{formatearFechaHora(abono.fecha)}</time>
                </td>
                <td data-etiqueta="Cuenta" className={estilos.datos}>
                  {abono.numeroCuenta}
                </td>
                <td data-etiqueta="Concepto">{abono.concepto ?? '—'}</td>
                <td data-etiqueta="Monto" className={`${estilos.numero} ${estilos.positivo}`}>
                  {formatearMonto(abono.monto)}
                </td>
                <td data-etiqueta="Saldo resultante" className={estilos.numero}>
                  {formatearMonto(abono.saldoResultante)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Paginador
          pagina={pagina}
          totalPaginas={totalPaginas}
          onCambiar={(numero) => {
            setPagina(numero);
            tabla.current?.focus();
          }}
        />
      </>
    );
  }

  return (
    <div className={estilos.hoja}>
      <h1 className={estilos.titulo}>Abonos realizados</h1>
      <p className={estilos.bajada}>Los abonos que hicieron los ejecutivos, del más reciente al más antiguo.</p>
      {cuerpo}
    </div>
  );
}
