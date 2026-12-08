import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FichaCliente } from '@/funcionalidades/ejecutivo/componentes/FichaCliente';

export const metadata: Metadata = { title: 'Ficha del cliente' };

/** Un id que no es un entero positivo no llega a la API. */
export default async function PaginaFichaCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const idCliente = /^\d{1,10}$/.test(id) ? Number(id) : 0;
  if (!Number.isSafeInteger(idCliente) || idCliente <= 0 || idCliente > 2_147_483_647) {
    notFound();
  }
  return <FichaCliente idCliente={idCliente} />;
}
