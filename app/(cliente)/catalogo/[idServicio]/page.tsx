import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DetalleServicio } from '@/funcionalidades/catalogo/componentes/DetalleServicio';

export const metadata: Metadata = { title: 'Detalle del servicio' };

/** En Next 16 `params` es una promesa. Un id que no es un entero positivo no llega a la API. */
export default async function PaginaServicio({ params }: { params: Promise<{ idServicio: string }> }) {
  const { idServicio } = await params;
  const id = /^\d{1,9}$/.test(idServicio) ? Number(idServicio) : 0;
  if (id <= 0) {
    notFound();
  }
  return <DetalleServicio idServicio={id} />;
}
