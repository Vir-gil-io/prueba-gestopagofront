import Link from 'next/link';
import type { ReactNode } from 'react';
import { DespertarServidor } from '@/compartido/ui/DespertarServidor';
import { Emblema } from '@/compartido/ui/Emblema';
import estilos from './publica.module.css';

/**
 * Ingreso, verificación y registro: franja con guilloché y una hoja centrada. Al abrirse despierta al servidor, que
 * Render gratuito duerme tras 15 min sin uso.
 */
export default function LayoutPublico({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={estilos.marco}>
      <DespertarServidor />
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
