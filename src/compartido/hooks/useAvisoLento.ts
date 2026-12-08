'use client';

import { useEffect, useState } from 'react';
import { AVISO_LENTO_MS } from '@/compartido/config';

/** `true` cuando `activo` lleva `ms` sin volver a `false`. */
export function useAvisoLento(activo: boolean, ms: number = AVISO_LENTO_MS): boolean {
  const [vencido, setVencido] = useState(false);

  useEffect(() => {
    if (!activo) {
      return undefined;
    }
    const id = setTimeout(() => setVencido(true), ms);
    return () => {
      clearTimeout(id);
      setVencido(false);
    };
  }, [activo, ms]);

  return activo && vencido;
}
