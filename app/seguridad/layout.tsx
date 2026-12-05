import type { ReactNode } from 'react';
import { MarcoCliente } from '@/compartido/ui/marcos/MarcoCliente';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

/** Seguridad es de ambos roles: cualquier sesión entra. Al marco solo llega el nombre. */
export default async function LayoutSeguridad({ children }: Readonly<{ children: ReactNode }>) {
  const { nombre } = await exigirSesion();
  return <MarcoCliente nombre={nombre}>{children}</MarcoCliente>;
}
