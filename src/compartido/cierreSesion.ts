import { INACTIVIDAD_MS } from './config';

export type CausaCierre = 'INACTIVIDAD' | 'LIMITE';

export interface CierreSesion {
  /** Momento (ms) en que Spring da la sesión por vencida. */
  en: number;
  causa: CausaCierre;
}

/**
 * Cuándo y por qué cierra Spring la sesión: lo primero entre 15 minutos sin uso y su duración máxima (`expiraMaximo`).
 * Spring revisa la duración máxima antes que la inactividad, así que un empate cuenta como límite. Solo usa fechas del
 * servidor, no el reloj de este equipo.
 */
export function cierreDeSesion(sesion: { ultimoUso: string; expiraMaximo: string } | null | undefined): CierreSesion | null {
  if (!sesion) {
    return null;
  }
  const porInactividad = Date.parse(sesion.ultimoUso) + INACTIVIDAD_MS;
  if (Number.isNaN(porInactividad)) {
    return null;
  }
  const limite = Date.parse(sesion.expiraMaximo);
  if (!Number.isNaN(limite) && limite <= porInactividad) {
    return { en: limite, causa: 'LIMITE' };
  }
  return { en: porInactividad, causa: 'INACTIVIDAD' };
}
