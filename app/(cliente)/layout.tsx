import type { ReactNode } from 'react';
import { MarcoCliente } from '@/compartido/ui/marcos/MarcoCliente';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

/** Zona del cliente. Al marco solo llega el nombre: el JWT se queda en el servidor. */
export default async function LayoutCliente({ children }: Readonly<{ children: ReactNode }>) {
  const { nombre } = await exigirSesion('CLIENTE');
  return <MarcoCliente nombre={nombre}>{children}</MarcoCliente>;
}
