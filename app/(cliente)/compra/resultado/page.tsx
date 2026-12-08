import type { Metadata } from 'next';
import { ResultadoCompra } from '@/funcionalidades/compra/componentes/ResultadoCompra';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

export const metadata: Metadata = { title: 'Resultado de la compra' };

/** El correo enmascarado sale de la cookie en el servidor: el aviso del comprobante no necesita otra consulta. */
export default async function PaginaResultado() {
  const { correoEnmascarado } = await exigirSesion('CLIENTE');
  return <ResultadoCompra correoEnmascarado={correoEnmascarado} />;
}
