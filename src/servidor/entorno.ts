import 'server-only';

export interface Entorno {
  /** URL de Spring sin la diagonal final. */
  apiUrl: string;
  /** Llave AES-256 de las cookies cifradas. */
  claveCookie: Uint8Array;
}

const HOSTS_LOCALES = new Set(['localhost', '127.0.0.1']);
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

function leerApiUrl(): string {
  const valor = process.env.API_URL?.trim();
  if (!valor) {
    throw new Error('Falta la variable de entorno API_URL');
  }
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new Error('API_URL no es una URL válida');
  }
  const local = url.protocol === 'http:' && HOSTS_LOCALES.has(url.hostname);
  if (url.protocol !== 'https:' && !local) {
    throw new Error('API_URL debe usar https (http solo se permite en localhost)');
  }
  return sinBarrasFinales(valor);
}

/** Recorre desde el final: lineal, sin la expresión regular que retrocede con muchas barras. */
function sinBarrasFinales(valor: string): string {
  let fin = valor.length;
  while (fin > 0 && valor.charAt(fin - 1) === '/') {
    fin -= 1;
  }
  return valor.slice(0, fin);
}

function leerClaveCookie(): Uint8Array {
  const valor = process.env.SESION_COOKIE_CLAVE?.trim();
  if (!valor) {
    throw new Error('Falta la variable de entorno SESION_COOKIE_CLAVE');
  }
  // El mensaje nunca incluye el valor: solo nombra la variable.
  if (!BASE64.test(valor)) {
    throw new Error('SESION_COOKIE_CLAVE debe estar en Base64');
  }
  const bytes = Buffer.from(valor, 'base64');
  if (bytes.length !== 32) {
    throw new Error('SESION_COOKIE_CLAVE debe medir 32 bytes');
  }
  return new Uint8Array(bytes);
}

/** Lee y valida las variables al usarse (no al importar), para que el build no las necesite. */
export function leerEntorno(): Entorno {
  return { apiUrl: leerApiUrl(), claveCookie: leerClaveCookie() };
}
