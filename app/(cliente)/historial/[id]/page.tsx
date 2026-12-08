import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DetalleCompra } from '@/funcionalidades/historial/componentes/DetalleCompra';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

export const metadata: Metadata = { title: 'Detalle de la compra' };

/** Un id que no es un entero positivo no llega a la API. El correo enmascarado sale de la cookie. */
export default async function PaginaCompra({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const idPago = /^\d{1,18}$/.test(id) ? Number(id) : 0;
  if (!Number.isSafeInteger(idPago) || idPago <= 0) {
    notFound();
  }
  const { correoEnmascarado } = await exigirSesion('CLIENTE');
  return <DetalleCompra idPago={idPago} correoEnmascarado={correoEnmascarado} />;
}
