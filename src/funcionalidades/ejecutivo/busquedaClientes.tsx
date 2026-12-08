'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { CriteriosClientes, ValoresBusqueda } from './esquemas/busqueda';

export interface BusquedaClientes {
  /** Lo que se escribió en el formulario, para mostrarlo igual al volver de una ficha. */
  valores: ValoresBusqueda;
  criterios: CriteriosClientes;
  /** Empieza en 0, como en Spring. */
  pagina: number;
  buscar(valores: ValoresBusqueda, criterios: CriteriosClientes): void;
  irAPagina(numero: number): void;
}

const Contexto = createContext<BusquedaClientes | null>(null);

interface Estado {
  valores: ValoresBusqueda;
  criterios: CriteriosClientes;
  pagina: number;
}

/**
 * Vive en el layout de /ejecutivo/clientes: al abrir una ficha y regresar se conservan la búsqueda y la página.
 * No va en la URL para que una CURP o un correo no queden en el historial del navegador ni en bitácoras.
 */
export function ProveedorBusquedaClientes({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado>({ valores: { criterio: 'nombre', texto: '' }, criterios: {}, pagina: 0 });
  const valor = useMemo<BusquedaClientes>(
    () => ({
      ...estado,
      buscar: (valores, criterios) => setEstado({ valores, criterios, pagina: 0 }),
      irAPagina: (pagina) => setEstado((actual) => ({ ...actual, pagina })),
    }),
    [estado],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useBusquedaClientes(): BusquedaClientes {
  const valor = useContext(Contexto);
  if (!valor) {
    throw new Error('useBusquedaClientes necesita ProveedorBusquedaClientes');
  }
  return valor;
}
