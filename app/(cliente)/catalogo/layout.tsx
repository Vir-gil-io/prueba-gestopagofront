import type { ReactNode } from 'react';
import { ProveedorCriterioCatalogo } from '@/funcionalidades/catalogo/criterio';

/** La búsqueda vive aquí: al abrir un servicio y regresar se conservan el texto, la categoría y la página. */
export default function LayoutCatalogo({ children }: Readonly<{ children: ReactNode }>) {
  return <ProveedorCriterioCatalogo>{children}</ProveedorCriterioCatalogo>;
}
