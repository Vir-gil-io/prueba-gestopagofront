import { readFile } from 'node:fs/promises';
import { RUTA_BUZON } from './entorno';

/** Un renglón del buzón que escribe el backend con `CORREO_PROVEEDOR=ARCHIVO`. */
export interface CorreoBuzon {
  id: string;
  fecha: string;
  destinatario: string;
  asunto: string;
  texto: string;
}

const ASUNTO_CODIGO = /^Tu código de verificación: (\d{6})$/;
const INTERVALO_MS = 250;
/** Tolerancia de reloj entre el proceso de pruebas y el backend (ambos corren en la misma máquina). */
const TOLERANCIA_MS = 500;

async function leerBuzon(): Promise<CorreoBuzon[]> {
  let contenido: string;
  try {
    contenido = await readFile(RUTA_BUZON, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return [];
    }
    throw error;
  }
  const correos: CorreoBuzon[] = [];
  for (const renglon of contenido.split('\n')) {
    if (!renglon.trim()) {
      continue;
    }
    try {
      correos.push(JSON.parse(renglon) as CorreoBuzon);
    } catch {
      // El último renglón puede estar a medio escribir: se lee en la siguiente vuelta.
    }
  }
  return correos;
}

/** Espera el correo más reciente para `correo` cuyo asunto cumpla `asunto`, escrito desde `desde`. */
export async function esperarCorreo(
  correo: string,
  asunto: RegExp,
  desde: Date = new Date(0),
  tiempoMaximoMs = 15_000,
): Promise<CorreoBuzon> {
  const destinatario = correo.toLowerCase();
  const limite = Date.now() + tiempoMaximoMs;
  const minimo = desde.getTime() - TOLERANCIA_MS;
  while (Date.now() < limite) {
    const encontrado = (await leerBuzon())
      .filter((c) => c.destinatario === destinatario && asunto.test(c.asunto) && Date.parse(c.fecha) >= minimo)
      .at(-1);
    if (encontrado) {
      return encontrado;
    }
    await new Promise((resolver) => setTimeout(resolver, INTERVALO_MS));
  }
  throw new Error(`No llegó al buzón un correo con asunto ${asunto} para ${destinatario}`);
}

/** El código de 6 dígitos del correo de verificación enviado a `correo` desde `desde`. */
export async function esperarCodigo(correo: string, desde: Date, tiempoMaximoMs = 15_000): Promise<string> {
  const mensaje = await esperarCorreo(correo, ASUNTO_CODIGO, desde, tiempoMaximoMs);
  const codigo = ASUNTO_CODIGO.exec(mensaje.asunto)?.[1];
  if (!codigo) {
    throw new Error('El correo de verificación no trae el código en el asunto');
  }
  return codigo;
}
