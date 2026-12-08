'use client';

import { useEffect, useState } from 'react';
import { useEnLinea } from '@/compartido/hooks/useEnLinea';
import estilos from './AvisosGlobales.module.css';

/** Cuánto se queda a la vista "Volvió la conexión.". */
const AVISO_RECONEXION_MS = 4_000;

const ONDAS = 'M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0';

function IconoRed({ sinRed }: { sinRed: boolean }) {
  return (
    <svg className={estilos.icono} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d={sinRed ? `${ONDAS}M3 3l18 18` : ONDAS}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="19" r="1.4" fill="currentColor" />
    </svg>
  );
}

/**
 * La región viva existe siempre para que el lector de pantalla anuncie el cambio. Sin red lo dice, y al volver
 * avisa unos segundos que ya hay conexión, como promete el primer aviso.
 */
export function AvisoSinConexion() {
  const enLinea = useEnLinea();
  // Se compara con el valor del render anterior (el patrón de React para reaccionar a un cambio sin un efecto). Al
  // hidratar sin red, el primer render del cliente usa el valor del servidor (con red) y no cuenta como "volvió".
  const [anterior, setAnterior] = useState(enLinea);
  const [reconectada, setReconectada] = useState(false);
  if (anterior !== enLinea) {
    setAnterior(enLinea);
    setReconectada(enLinea);
  }

  useEffect(() => {
    if (!reconectada) {
      return undefined;
    }
    const id = setTimeout(() => setReconectada(false), AVISO_RECONEXION_MS);
    return () => clearTimeout(id);
  }, [reconectada]);

  let mensaje: string | null = null;
  if (!enLinea) {
    mensaje = 'Sin conexión. Te avisaremos cuando vuelva la red.';
  } else if (reconectada) {
    mensaje = 'Volvió la conexión.';
  }

  return (
    <div role="status" className={estilos.region}>
      {mensaje && (
        <p className={estilos.ficha}>
          <IconoRed sinRed={!enLinea} />
          {mensaje}
        </p>
      )}
    </div>
  );
}
