import { randomBytes, randomInt } from 'node:crypto';
import { digitoVerificadorCurp } from '../../src/compartido/validacion/curp';
import { variable } from './entorno';

/** Contraseña de los clientes de prueba: aleatoria por corrida y conforme a la política del backend. */
export function passwordClientes(): string {
  return variable('E2E_PASSWORD_CLIENTES');
}

const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const VOCALES = 'AEIOU';
const CONSONANTES = 'BCDFGHJKLMNPQRSTVWXZ';
const DIGITOS = '0123456789';

function alAzar(alfabeto: string): string {
  return alfabeto.charAt(randomInt(alfabeto.length));
}

function dosDigitos(valor: number): string {
  return String(valor).padStart(2, '0');
}

export type Sexo = 'H' | 'M';

export interface Identidad {
  curp: string;
  rfc: string;
  /** AAAA-MM-DD, la misma que indica la CURP. */
  fechaNacimiento: string;
  sexo: Sexo;
}

/** CURP aleatoria con formato de RENAPO, nacida en la CDMX entre 1970 y 1999, y con el dígito verificador correcto. */
export function curpValida(sexo: Sexo = randomInt(2) === 0 ? 'H' : 'M'): string {
  const anio = 1970 + randomInt(30);
  const mes = 1 + randomInt(12);
  const dia = 1 + randomInt(28);
  const curp17 =
    alAzar(CONSONANTES) +
    alAzar(VOCALES) +
    alAzar(LETRAS) +
    alAzar(LETRAS) +
    dosDigitos(anio % 100) +
    dosDigitos(mes) +
    dosDigitos(dia) +
    sexo +
    'DF' +
    alAzar(CONSONANTES) +
    alAzar(CONSONANTES) +
    alAzar(CONSONANTES) +
    alAzar(DIGITOS); // Un dígito en la posición 17 indica que nació antes del 2000.
  return curp17 + digitoVerificadorCurp(curp17);
}

/** RFC con homoclave que coincide con la fecha de la CURP. */
export function rfcPara(curp: string): string {
  return curp.slice(0, 10) + alAzar(LETRAS + DIGITOS) + alAzar(LETRAS + DIGITOS) + alAzar('A' + DIGITOS);
}

export function identidadAleatoria(): Identidad {
  const curp = curpValida();
  return {
    curp,
    rfc: rfcPara(curp),
    fechaNacimiento: `19${curp.slice(4, 6)}-${curp.slice(6, 8)}-${curp.slice(8, 10)}`,
    sexo: curp.charAt(10) as Sexo,
  };
}

/** Correo que no se repite entre corridas: `cliente.<marca>@example.test`. */
export function correoUnico(prefijo = 'cliente'): string {
  return `${prefijo}.${Date.now().toString(36)}${randomBytes(3).toString('hex')}@example.test`;
}

export function telefonoAleatorio(): string {
  return `55${String(randomInt(100_000_000)).padStart(8, '0')}`;
}

/**
 * Referencia de recibo con el prefijo que elige el escenario del simulador (`RECHAZO02`, `TIMEOUT`…). El resto es
 * aleatorio porque el backend rechaza como duplicado un pago idéntico dentro de 24 h.
 */
export function referenciaUnica(prefijo = 'REF'): string {
  return `${prefijo}${randomBytes(6).toString('hex').toUpperCase()}`;
}

const NOMBRES = ['Lucía', 'Mateo', 'Valeria', 'Santiago', 'Renata', 'Emiliano', 'Ximena', 'Diego'];
const APELLIDOS = ['Hernández', 'García', 'Martínez', 'López', 'González', 'Pérez', 'Rodríguez', 'Sánchez', 'Núñez'];

export function nombreAleatorio(): { nombre: string; apellidoPaterno: string; apellidoMaterno: string } {
  return {
    nombre: NOMBRES[randomInt(NOMBRES.length)] ?? 'Lucía',
    apellidoPaterno: APELLIDOS[randomInt(APELLIDOS.length)] ?? 'García',
    apellidoMaterno: APELLIDOS[randomInt(APELLIDOS.length)] ?? 'López',
  };
}

export function escaparRegex(texto: string): string {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
