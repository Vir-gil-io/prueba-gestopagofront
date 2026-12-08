import type { Metadata } from 'next';
import { BuscadorClientes } from '@/funcionalidades/ejecutivo/componentes/BuscadorClientes';

export const metadata: Metadata = { title: 'Clientes' };

export default function PaginaClientes() {
  return <BuscadorClientes />;
}
