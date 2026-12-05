import { partesDeFecha } from './reglas';

/** `@Curp` del backend: formato de RENAPO con las 32 entidades más NE (nacido en el extranjero). */
export const CURP_REGEX =
  /^[A-Z][AEIOUX][A-Z]{2}\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[HMX](AS|BC|BS|CC|CL|CM|CS|CH|DF|DG|GT|GR|HG|JC|MC|MN|MS|NT|NL|OC|PL|QT|QR|SP|SL|SR|TC|TS|TL|VZ|YN|ZS|NE)[B-DF-HJ-NP-TV-Z]{3}[A-Z\d]\d$/i;

const DICCIONARIO = '0123456789ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

export type SexoCurp = 'H' | 'M' | 'X';

/** Dígito verificador de RENAPO para los primeros 17 caracteres. */
export function digitoVerificadorCurp(curp17: string): string {
  const caracteres = Array.from(curp17.toUpperCase()).slice(0, 17);
  const suma = caracteres.reduce((total, caracter, indice) => total + DICCIONARIO.indexOf(caracter) * (18 - indice), 0);
  return String((10 - (suma % 10)) % 10);
}

export function validarCurp(curp: string): { formato: boolean; digito: boolean } {
  const valor = curp.toUpperCase();
  const formato = CURP_REGEX.test(valor);
  return { formato, digito: formato && digitoVerificadorCurp(valor.slice(0, 17)) === valor.charAt(17) };
}

/** Fecha de nacimiento que indica la CURP (AAAA-MM-DD): la posición 17 es un dígito antes de 2000 y una letra después. */
export function fechaDeCurp(curp: string): string | null {
  const valor = curp.toUpperCase();
  if (!CURP_REGEX.test(valor)) {
    return null;
  }
  const siglo = /\d/.test(valor.charAt(16)) ? '19' : '20';
  return `${siglo}${valor.slice(4, 6)}-${valor.slice(6, 8)}-${valor.slice(8, 10)}`;
}

/** Si la CURP coincide con la fecha y el sexo capturados; `null` cuando falta alguno de los dos datos. */
export function coincidenciasCurp(
  curp: string,
  fechaNacimiento: string,
  sexo: SexoCurp | '',
): { fecha: boolean | null; sexo: boolean | null } {
  const fechaCurp = fechaDeCurp(curp);
  if (!fechaCurp) {
    return { fecha: null, sexo: null };
  }
  return {
    fecha: partesDeFecha(fechaNacimiento) ? fechaCurp === fechaNacimiento : null,
    sexo: sexo ? curp.toUpperCase().charAt(10) === sexo : null,
  };
}
