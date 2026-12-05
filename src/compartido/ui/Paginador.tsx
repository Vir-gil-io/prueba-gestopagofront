'use client';

import { Boton } from './Boton';
import estilos from './Paginador.module.css';

/** `pagina` empieza en 0, como en Spring. Con una sola página no se muestra. */
export function Paginador({
  pagina,
  totalPaginas,
  onCambiar,
}: {
  pagina: number;
  totalPaginas: number;
  onCambiar: (pagina: number) => void;
}) {
  if (totalPaginas <= 1) {
    return null;
  }
  return (
    <nav className={estilos.paginador} aria-label="Paginación">
      <Boton variante="secundario" disabled={pagina <= 0} onClick={() => onCambiar(pagina - 1)}>
        Anterior
      </Boton>
      <p className={estilos.posicion} aria-live="polite">
        Página {pagina + 1} de {totalPaginas}
      </p>
      <Boton variante="secundario" disabled={pagina >= totalPaginas - 1} onClick={() => onCambiar(pagina + 1)}>
        Siguiente
      </Boton>
    </nav>
  );
}
