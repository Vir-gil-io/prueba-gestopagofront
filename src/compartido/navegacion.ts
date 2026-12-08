/**
 * Navegación completa, no del lado del cliente: descarta en memoria las consultas de la sesión que terminó
 * (saldo, historial), así otra persona que ingrese en la misma pestaña no las ve ni por un instante.
 */
export function navegarFuera(url: string): void {
  saliendo = true;
  window.location.replace(url);
}

/**
 * Una salida que la app decidió (sesión terminada o cerrada). Quien pide confirmación al salir (una compra en curso)
 * no la pide en este caso: el navegador preguntaría "¿Salir del sitio?" sin que la persona pueda elegir quedarse.
 */
let saliendo = false;

export function saliendoDeLaSesion(): boolean {
  return saliendo;
}

/** Solo para pruebas. */
export function reiniciarSalida(): void {
  saliendo = false;
}
