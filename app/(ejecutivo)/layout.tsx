import type { ReactNode } from 'react';
import { MarcoEjecutivo } from '@/compartido/ui/marcos/MarcoEjecutivo';
import { exigirSesion } from '@/servidor/sesion/exigirSesion';

/** Panel del ejecutivo. Al marco solo llega el nombre: el JWT se queda en el servidor. */
export default async function LayoutEjecutivo({ children }: Readonly<{ children: ReactNode }>) {
  const { nombre } = await exigirSesion('EJECUTIVO');
  return <MarcoEjecutivo nombre={nombre}>{children}</MarcoEjecutivo>;
}
