/**
 * La espera entre envíos de código es por usuario: si otro ingreso acaba de pedir uno (por ejemplo, desde la app),
 * este todavía no tiene el suyo y el mensaje del servidor ("pedir otro código") no aplica.
 */
export const MENSAJE_ESPERA_PRIMER_ENVIO =
  'Hace un momento enviamos un código para otro inicio de sesión. Te enviaremos el de este en cuanto termine la espera.';
