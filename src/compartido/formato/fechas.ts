const ZONA = 'America/Mexico_City';

const FECHA_HORA = new Intl.DateTimeFormat('es-MX', {
  timeZone: ZONA,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const HORA = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** "4 dic 2026, 10:42" en hora del centro de México. */
export function formatearFechaHora(iso: string): string {
  return FECHA_HORA.format(new Date(iso));
}

/** "10:42" en hora del centro de México. */
export function formatearHora(iso: string): string {
  return HORA.format(new Date(iso));
}

const DIA_MES = new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, day: 'numeric', month: 'long' });

// en-CA da AAAA-MM-DD: sirve para comparar días sin depender de la zona del equipo.
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });

/** "3 de diciembre" en hora del centro de México. */
export function formatearDiaMes(iso: string): string {
  return DIA_MES.format(new Date(iso));
}

/** Si `iso` cae el mismo día que `referencia` en hora del centro de México. */
export function mismoDia(iso: string, referencia: Date): boolean {
  return DIA.format(new Date(iso)) === DIA.format(referencia);
}
