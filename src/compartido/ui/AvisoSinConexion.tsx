'use client';

import { useEnLinea } from '@/compartido/hooks/useEnLinea';
import estilos from './AvisosGlobales.module.css';

/** La región viva existe siempre para que el lector de pantalla anuncie el cambio. */
export function AvisoSinConexion() {
  const enLinea = useEnLinea();
  return (
    <div role="status" className={estilos.region}>
      {!enLinea && (
        <p className={estilos.ficha}>
          <svg className={estilos.icono} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path
              d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <circle cx="12" cy="19" r="1.4" fill="currentColor" />
          </svg>
          Sin conexión. Te avisaremos cuando vuelva la red.
        </p>
      )}
    </div>
  );
}
