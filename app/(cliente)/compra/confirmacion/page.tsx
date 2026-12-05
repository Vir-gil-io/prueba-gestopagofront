import type { Metadata } from 'next';
import { ResumenCompra } from '@/funcionalidades/compra/componentes/ResumenCompra';

export const metadata: Metadata = { title: 'Confirmar compra' };

export default function PaginaConfirmacion() {
  return <ResumenCompra />;
}
