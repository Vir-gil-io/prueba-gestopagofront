'use client';

import { useQuery } from '@tanstack/react-query';
import { pedir } from '@/compartido/http/api';

/** Mientras dure, no se vuelve a pedir: el BFF ya recuerda que Spring contestó. */
const VIGENCIA_MS = 5 * 60_000;

/**
 * Despierta al servidor en cuanto se abre una pantalla pública, para que Render ya haya arrancado cuando la persona
 * toque "Ingresar". Mientras tanto, AvisoServidorLento explica la espera. Si falla no muestra nada ni saca de la
 * pantalla: la siguiente petición lo vuelve a intentar y muestra su propio error.
 */
export function DespertarServidor(): null {
  useQuery({
    queryKey: ['despertar'],
    queryFn: ({ signal }) => pedir<Record<string, never>>('/api/despertar', {}, { signal }),
    staleTime: VIGENCIA_MS,
    retry: false,
    meta: { manejarSesion: false },
  });
  return null;
}
