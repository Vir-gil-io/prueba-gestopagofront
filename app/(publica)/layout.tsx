import Link from 'next/link';
import type { ReactNode } from 'react';
import estilos from './publica.module.css';

function Emblema() {
  return (
    <svg className={estilos.emblema} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="18" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="20" cy="20" r="13.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="2 2.4" />
      <path d="M13 21.5l4.5 4.5L27.5 15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Ingreso, verificación y registro: franja con guilloché y una hoja centrada. */
export default function LayoutPublico({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={estilos.marco}>
      <header className={estilos.encabezado}>
        <Link href="/" className={estilos.marca}>
          <Emblema />
          Ventanilla
        </Link>
      </header>
      <main id="contenido" tabIndex={-1} className={estilos.contenido}>
        <div className={estilos.hoja}>{children}</div>
      </main>
    </div>
  );
}
