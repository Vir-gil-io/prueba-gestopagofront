import type { Metadata } from 'next';
import { ListaHistorial } from '@/funcionalidades/historial/componentes/ListaHistorial';

export const metadata: Metadata = { title: 'Historial de compras' };

export default function PaginaHistorial() {
  return <ListaHistorial />;
}
