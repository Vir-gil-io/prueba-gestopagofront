import type { ReactNode } from 'react';
import { ProveedorBusquedaClientes } from '@/funcionalidades/ejecutivo/busquedaClientes';

/** La búsqueda vive aquí: al abrir una ficha y volver se conservan el criterio, el texto y la página. */
export default function LayoutClientes({ children }: Readonly<{ children: ReactNode }>) {
  return <ProveedorBusquedaClientes>{children}</ProveedorBusquedaClientes>;
}
