import { partesDeFecha } from './reglas';

/** `@Rfc` del backend: 12 caracteres (persona moral) o 13 (persona física); la homoclave termina en A o dígito. */
export const RFC_REGEX = /^[A-ZÑ&]{3,4}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[A-Z\d]{2}[A\d]$/i;

/** AAMMDD que indica el RFC, o `null` si no tiene formato. */
export function fechaDeRfc(rfc: string): string | null {
  const valor = rfc.toUpperCase();
  if (!RFC_REGEX.test(valor)) {
    return null;
  }
  const inicio = valor.length === 13 ? 4 : 3;
  return valor.slice(inicio, inicio + 6);
}

/**
 * Si la fecha del RFC (AAMMDD) coincide con la de nacimiento. Igual que el backend, se compara con 12 y con 13
 * caracteres. `null` si falta el formato del RFC o la fecha.
 */
export function coincideRfcConFecha(rfc: string, fechaNacimiento: string): boolean | null {
  const fechaRfc = fechaDeRfc(rfc);
  if (!fechaRfc || !partesDeFecha(fechaNacimiento)) {
    return null;
  }
  const [anio, mes, dia] = fechaNacimiento.split('-');
  return fechaRfc === `${anio?.slice(2)}${mes}${dia}`;
}
