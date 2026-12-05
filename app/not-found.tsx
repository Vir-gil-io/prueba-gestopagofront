import type { Metadata } from 'next';
import Link from 'next/link';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';

export const metadata: Metadata = { title: 'Página no encontrada' };

export default function NoEncontrada() {
  return (
    <main id="contenido" tabIndex={-1}>
      <EstadoVacio
        titulo="No encontramos esta página."
        descripcion="Puede que la dirección esté mal escrita o que la página ya no exista."
        accion={<Link href="/">Ir al inicio</Link>}
      />
    </main>
  );
}
