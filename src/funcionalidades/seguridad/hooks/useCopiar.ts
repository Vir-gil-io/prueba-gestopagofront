'use client';

import { useEffect, useState } from 'react';

const CONFIRMACION_MS = 4_000;

/**
 * Copia texto al portapapeles y recuerda por unos segundos que se copió, para confirmarlo en pantalla. Si el
 * navegador lo niega, `fallo` lo dice y la persona puede seleccionar el texto a mano.
 */
export function useCopiar() {
  const [estado, setEstado] = useState<'listo' | 'copiado' | 'fallo'>('listo');

  useEffect(() => {
    if (estado !== 'copiado') {
      return undefined;
    }
    const temporizador = setTimeout(() => setEstado('listo'), CONFIRMACION_MS);
    return () => clearTimeout(temporizador);
  }, [estado]);

  const copiar = async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado('copiado');
    } catch {
      setEstado('fallo');
    }
  };

  return { copiar, copiado: estado === 'copiado', fallo: estado === 'fallo' };
}
