import type { Metadata } from 'next';
import { ListaAbonos } from '@/funcionalidades/ejecutivo/componentes/ListaAbonos';

export const metadata: Metadata = { title: 'Abonos realizados' };

export default function PaginaAbonos() {
  return <ListaAbonos />;
}
