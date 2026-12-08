'use client';

import type { ReactNode } from 'react';
import { Boton } from './Boton';
import estilos from './Paginador.module.css';

/**
 * En los extremos el botón queda con aria-disabled y no con disabled: un botón deshabilitado suelta el foco y quien
 * navega con teclado volvería al inicio de la página. Sigue enfocable, se anuncia "no disponible" y no hace nada.
 */
function BotonPagina({ inactivo, onIr, children }: { inactivo: boolean; onIr: () => void; children: ReactNode }) {
  return (
    <Boton variante="secundario" aria-disabled={inactivo || undefined} onClick={inactivo ? undefined : onIr}>
      {children}
    </Boton>
  );
}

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
      <BotonPagina inactivo={pagina <= 0} onIr={() => onCambiar(pagina - 1)}>
        Anterior
      </BotonPagina>
      <p className={estilos.posicion} aria-live="polite">
        Página {pagina + 1} de {totalPaginas}
      </p>
      <BotonPagina inactivo={pagina >= totalPaginas - 1} onIr={() => onCambiar(pagina + 1)}>
        Siguiente
      </BotonPagina>
    </nav>
  );
}
