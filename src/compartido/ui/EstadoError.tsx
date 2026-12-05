'use client';

import { Boton } from './Boton';
import estilos from './Estados.module.css';

/** Error al cargar: qué pasó y, si se puede, reintentar. */
export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <section className={`${estilos.estado} ${estilos.error}`} role="alert">
      <svg className={estilos.pictograma} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
        <circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M24 14v13M24 32v2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <p className={estilos.titulo}>{mensaje}</p>
      {onReintentar && (
        <div className={estilos.accion}>
          <Boton variante="secundario" onClick={onReintentar}>
            Reintentar
          </Boton>
        </div>
      )}
    </section>
  );
}
