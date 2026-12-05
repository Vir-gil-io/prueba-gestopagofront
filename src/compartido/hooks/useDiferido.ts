'use client';

import { useEffect, useState } from 'react';

/** Devuelve `valor` cuando deja de cambiar durante `ms` (búsquedas mientras se escribe). */
export function useDiferido<T>(valor: T, ms: number): T {
  const [diferido, setDiferido] = useState(valor);

  useEffect(() => {
    const id = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(id);
  }, [valor, ms]);

  return diferido;
}
