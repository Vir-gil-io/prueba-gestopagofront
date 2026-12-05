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
