'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { Paginador } from '@/compartido/ui/Paginador';
import { useHistorial } from '../hooks/useHistorial';
import { usePaginaHistorial } from '../paginaHistorial';
import { FilaCompra } from './FilaCompra';
import estilos from './Historial.module.css';

const MENSAJE_ERROR = 'No pudimos cargar tu historial. Inténtalo de nuevo.';

/**
 * /historial: compras aplicadas del cliente, de la más reciente a la más antigua, 10 por página. Al cambiar de
 * página el foco va a la lista, que sigue visible (atenuada) mientras llega la nueva.
 */
export function ListaHistorial() {
  const { pagina, irAPagina } = usePaginaHistorial();
  const historial = useHistorial(pagina);
  const lista = useRef<HTMLUListElement>(null);

  const cambiarPagina = (numero: number) => {
    irAPagina(numero);
    lista.current?.focus();
  };

  let cuerpo;
  if (historial.isPending) {
    cuerpo = <Esqueleto lineas={5} />;
  } else if (historial.isError) {
    const mensaje = historial.error instanceof ErrorApi ? historial.error.message : MENSAJE_ERROR;
    cuerpo = <EstadoError mensaje={mensaje} onReintentar={() => void historial.refetch()} />;
  } else if (historial.data.contenido.length === 0) {
    cuerpo = (
      <EstadoVacio
        titulo="Aún no tienes compras."
        descripcion="Cuando pagues un servicio, aparecerá aquí."
        accion={
          <Link className={estilos.enlaceAccion} href="/catalogo">
            Ir al catálogo
          </Link>
        }
      />
    );
  } else {
    const { contenido, totalPaginas } = historial.data;
    cuerpo = (
      <>
        <ul
          ref={lista}
          className={estilos.lista}
          aria-label="Compras"
          aria-busy={historial.isPlaceholderData}
          tabIndex={-1}
        >
          {contenido.map((pago) => (
            <FilaCompra key={pago.id} pago={pago} />
          ))}
        </ul>
        <Paginador pagina={pagina} totalPaginas={totalPaginas} onCambiar={cambiarPagina} />
      </>
    );
  }

  return (
    <div className={estilos.hoja}>
      <h1 className={estilos.titulo}>Historial de compras</h1>
      <p className={estilos.bajada}>Tus compras aplicadas, de la más reciente a la más antigua.</p>
      {cuerpo}
    </div>
  );
}
