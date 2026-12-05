/**
 * Reglas de los formularios, copiadas de las anotaciones del backend (`validacion/`). El servidor las vuelve
 * a revisar; aquí sirven para avisar mientras se escribe.
 */

/** `@NombrePersona`: letras de cualquier idioma y espacios, de 2 a 50. */
export const NOMBRE_PERSONA = /^[\p{L} ]+$/u;

/** `@NombreLugar`: letras, espacios, puntos, guiones, apóstrofos y paréntesis, de 2 a 50. */
export const NOMBRE_LUGAR = /^[\p{L} .'’()-]+$/u;

/** `@TextoValido`: letras, números, espacios y . , # ' / & ( ) -. Rechaza `<`, `>` y comillas dobles. */
export const TEXTO_LIBRE = /^[\p{L}\p{N} .,#'/&()-]+$/u;

/** `@CorreoElectronico`. */
export const CORREO = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const DIEZ_DIGITOS = /^\d{10}$/;
export const CINCO_DIGITOS = /^\d{5}$/;

const FECHA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

// en-CA da AAAA-MM-DD; la edad se cuenta con el día de la Ciudad de México, como el backend.
const DIA_MEXICO = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Mexico_City',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Hoy en la Ciudad de México, como AAAA-MM-DD. */
export function hoyEnMexico(): string {
  return DIA_MEXICO.format(new Date());
}

/** Año, mes y día de una fecha AAAA-MM-DD que existe en el calendario; `null` si no. */
export function partesDeFecha(fecha: string): [number, number, number] | null {
  const partes = FECHA_ISO.exec(fecha);
  if (!partes) {
    return null;
  }
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const comprobacion = new Date(Date.UTC(anio, mes - 1, dia));
  const existe =
    comprobacion.getUTCFullYear() === anio && comprobacion.getUTCMonth() === mes - 1 && comprobacion.getUTCDate() === dia;
  return existe ? [anio, mes, dia] : null;
}

/** Años cumplidos entre `fecha` y `hoy` (las dos AAAA-MM-DD), como `Period` de Java. */
export function edadCumplida(fecha: string, hoy: string = hoyEnMexico()): number | null {
  const nacimiento = partesDeFecha(fecha);
  const referencia = partesDeFecha(hoy);
  if (!nacimiento || !referencia) {
    return null;
  }
  const [anio, mes, dia] = nacimiento;
  const [anioHoy, mesHoy, diaHoy] = referencia;
  const aunNoCumple = mesHoy < mes || (mesHoy === mes && diaHoy < dia);
  return anioHoy - anio - (aunNoCumple ? 1 : 0);
}

/** La misma fecha de hoy, `anios` atrás (el 29 de febrero pasa al 28 si ese año no es bisiesto). */
export function haceAnios(anios: number, hoy: string = hoyEnMexico()): string {
  const [anio, mes, dia] = partesDeFecha(hoy) ?? [1970, 1, 1];
  const destino = anio - anios;
  const ultimoDia = new Date(Date.UTC(destino, mes, 0)).getUTCDate();
  return `${String(destino).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(Math.min(dia, ultimoDia)).padStart(2, '0')}`;
}

/** "1990-05-15" → "15/05/1990". */
export function fechaLegible(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}
