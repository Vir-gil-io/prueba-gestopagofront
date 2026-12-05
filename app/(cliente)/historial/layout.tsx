import type { ReactNode } from 'react';
import { ProveedorPaginaHistorial } from '@/funcionalidades/historial/paginaHistorial';

/** La página del historial vive aquí: al abrir una compra y regresar se conserva. */
export default function LayoutHistorial({ children }: Readonly<{ children: ReactNode }>) {
  return <ProveedorPaginaHistorial>{children}</ProveedorPaginaHistorial>;
}
