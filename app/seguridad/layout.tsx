import type { ReactNode } from 'react';
import { MarcoCliente } from '@/compartido/ui/marcos/MarcoCliente';
import { MarcoEjecutivo } from '@/compartido/ui/marcos/MarcoEjecutivo';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

/** Seguridad es de ambos roles: cada uno la ve dentro de su propio marco. Al marco solo llega el nombre. */
export default async function LayoutSeguridad({ children }: Readonly<{ children: ReactNode }>) {
  const { nombre, rol } = await exigirSesion();
  const Marco = rol === 'EJECUTIVO' ? MarcoEjecutivo : MarcoCliente;
  return <Marco nombre={nombre}>{children}</Marco>;
}
