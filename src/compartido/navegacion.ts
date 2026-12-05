/**
 * Navegación completa, no del lado del cliente: descarta en memoria las consultas de la sesión que terminó
 * (saldo, historial), así otra persona que ingrese en la misma pestaña no las ve ni por un instante.
 */
export function navegarFuera(url: string): void {
  window.location.replace(url);
}
