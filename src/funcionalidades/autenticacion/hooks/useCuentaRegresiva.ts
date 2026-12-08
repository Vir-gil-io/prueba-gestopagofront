'use client';

import { useCallback, useEffect, useState } from 'react';

/** Segundos que faltan para volver a permitir algo (reenviar un código). */
export function useCuentaRegresiva(segundos: number): { restante: number; reiniciar(s: number): void } {
  const [{ fin, ahora }, setTiempos] = useState(() => {
    const inicio = Date.now();
    return { fin: inicio + segundos * 1_000, ahora: inicio };
  });
  const restante = Math.max(0, Math.ceil((fin - ahora) / 1_000));
  const activa = restante > 0;

  useEffect(() => {
    if (!activa) {
      return undefined;
    }
    const id = setInterval(() => setTiempos((previos) => ({ ...previos, ahora: Date.now() })), 1_000);
    return () => clearInterval(id);
  }, [activa, fin]);

  const reiniciar = useCallback((nuevos: number) => {
    const inicio = Date.now();
    setTiempos({ fin: inicio + nuevos * 1_000, ahora: inicio });
  }, []);

  return { restante, reiniciar };
}

/** "1:05" */
export function minutosYSegundos(segundos: number): string {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}
