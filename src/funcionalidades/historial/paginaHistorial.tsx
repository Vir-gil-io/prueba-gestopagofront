'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export interface PaginaHistorial {
  /** Empieza en 0, como en Spring. */
  pagina: number;
  irAPagina(numero: number): void;
}

const Contexto = createContext<PaginaHistorial | null>(null);

/** Vive en el layout de /historial: al abrir una compra y regresar se conserva la página que se veía. */
export function ProveedorPaginaHistorial({ children }: { children: ReactNode }) {
  const [pagina, irAPagina] = useState(0);
  const valor = useMemo<PaginaHistorial>(() => ({ pagina, irAPagina }), [pagina]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePaginaHistorial(): PaginaHistorial {
  const valor = useContext(Contexto);
  if (!valor) {
    throw new Error('usePaginaHistorial necesita ProveedorPaginaHistorial');
  }
  return valor;
}
