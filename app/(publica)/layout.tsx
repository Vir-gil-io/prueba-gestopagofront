import Link from 'next/link';
import type { ReactNode } from 'react';
import { Emblema } from '@/compartido/ui/Emblema';
import estilos from './publica.module.css';

/** Ingreso, verificación y registro: franja con guilloché y una hoja centrada. */
export default function LayoutPublico({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={estilos.marco}>
      <header className={estilos.encabezado}>
        <Link href="/" className={estilos.marca}>
          <Emblema className={estilos.emblema} />
          Ventanilla
        </Link>
      </header>
      <main id="contenido" tabIndex={-1} className={estilos.contenido}>
        <div className={estilos.hoja}>{children}</div>
      </main>
    </div>
  );
}
