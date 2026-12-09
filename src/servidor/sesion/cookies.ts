import 'server-only';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { z } from 'zod';
import { esquemaMetodo, esquemaRol, type MetodoSegundoFactor, type Rol } from '@/compartido/contrato/autenticacion';
import { leerEntorno } from '@/servidor/entorno';

/** Datos de la sesión que el BFF guarda cifrados. Los tiempos son milisegundos epoch. */
export interface DatosSesion {
  jwt: string;
  jwtExpira: number;
  expiraMaximo: number;
  rol: Rol;
  nombre: string;
  correoEnmascarado: string;
  totpActivo: boolean;
}

/** Desafío del login en dos pasos, entre la contraseña y el segundo factor. */
export interface DatosDesafio {
  desafio: string;
  expira: number;
  metodos: MetodoSegundoFactor[];
  correoEnmascarado: string;
}

/**
 * Dispositivo donde el cliente verificó hoy su segundo factor y pidió no volver a escribir un código. La llave
 * vence a la medianoche (la fija Spring); el correo evita probarla cuando entra otra persona.
 */
export interface DatosDispositivo {
  llave: string;
  correo: string;
  vence: number;
}

export const COOKIE_SESION = '__Host-ventanilla_sesion';
export const COOKIE_DESAFIO = '__Host-ventanilla_desafio';
export const COOKIE_DISPOSITIVO = '__Host-ventanilla_dispositivo';

const ALGORITMOS = { keyManagementAlgorithms: ['dir'], contentEncryptionAlgorithms: ['A256GCM'] };

type TipoCookie = 'sesion' | 'desafio' | 'dispositivo';

// z.object descarta las llaves que no declara (tipo, iat, exp).
const esquemaSesion = z.object({
  jwt: z.string().min(1),
  jwtExpira: z.number().int(),
  expiraMaximo: z.number().int(),
  rol: esquemaRol,
  nombre: z.string(),
  correoEnmascarado: z.string(),
  totpActivo: z.boolean(),
});

const esquemaDesafio = z.object({
  desafio: z.string().min(1),
  expira: z.number().int(),
  metodos: z.array(esquemaMetodo),
  correoEnmascarado: z.string(),
});

const esquemaDispositivo = z.object({
  llave: z.string().min(1),
  correo: z.string().min(1),
  vence: z.number().int(),
});

async function sellar(tipo: TipoCookie, datos: object, expira: number): Promise<string> {
  return new EncryptJWT({ ...datos, tipo })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expira / 1000))
    .encrypt(leerEntorno().claveCookie);
}

async function abrir<T extends z.ZodType>(
  valor: string | undefined,
  tipo: TipoCookie,
  esquema: T,
): Promise<z.infer<T> | null> {
  if (!valor) {
    return null;
  }
  const { claveCookie } = leerEntorno();
  try {
    const { payload } = await jwtDecrypt(valor, claveCookie, ALGORITMOS);
    // Una cookie de desafío nunca sirve como sesión, ni al revés.
    if (payload.tipo !== tipo) {
      return null;
    }
    const resultado = esquema.safeParse(payload);
    return resultado.success ? resultado.data : null;
  } catch {
    // Alterada, vencida o cifrada con otra llave: se trata como si no existiera.
    return null;
  }
}

/** La cookie de sesión vive hasta la duración máxima: el JWT dentro se renueva antes. */
export function sellarSesion(d: DatosSesion): Promise<string> {
  return sellar('sesion', d, d.expiraMaximo);
}

export function sellarDesafio(d: DatosDesafio): Promise<string> {
  return sellar('desafio', d, d.expira);
}

export function sellarDispositivo(d: DatosDispositivo): Promise<string> {
  return sellar('dispositivo', d, d.vence);
}

export function abrirSesion(valor: string | undefined): Promise<DatosSesion | null> {
  return abrir(valor, 'sesion', esquemaSesion);
}

export function abrirDesafio(valor: string | undefined): Promise<DatosDesafio | null> {
  return abrir(valor, 'desafio', esquemaDesafio);
}

export function abrirDispositivo(valor: string | undefined): Promise<DatosDispositivo | null> {
  return abrir(valor, 'dispositivo', esquemaDispositivo);
}

export function opcionesCookie(expira: number): {
  httpOnly: true;
  secure: true;
  sameSite: 'strict';
  path: '/';
  expires: Date;
} {
  return { httpOnly: true, secure: true, sameSite: 'strict', path: '/', expires: new Date(expira) };
}
