import type { ReactNode } from 'react';
import estilos from './Estados.module.css';

/** Pantalla sin datos: dice qué falta y ofrece el siguiente paso. */
export function EstadoVacio({ titulo, descripcion, accion }: { titulo: string; descripcion: string; accion?: ReactNode }) {
  return (
    <section className={estilos.estado}>
      <svg className={estilos.pictograma} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <path
          d="M12 6h24v36l-4-3-4 3-4-3-4 3-4-3-4 3z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M18 16h12M18 22h12M18 28h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <h2 className={estilos.titulo}>{titulo}</h2>
      <p className={estilos.descripcion}>{descripcion}</p>
      {accion && <div className={estilos.accion}>{accion}</div>}
    </section>
  );
}
