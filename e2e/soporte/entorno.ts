import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';

/**
 * Entorno de las pruebas funcionales. Lo carga `playwright.config.ts` y lo heredan los workers: los secretos se
 * generan una sola vez por corrida con `??=` y nunca se imprimen.
 *
 * Puertos propios para no chocar con lo del día a día: Spring en 8091 (no 8081, el del `bootRun`), el front en 3300
 * (no 3000, el de `next dev`) y el simulador en 8199 (no 8099, el de las demostraciones locales). Fuera de CI,
 * Playwright reutiliza lo que ya escuche en estos puertos, así que solo encuentra servidores de una corrida anterior.
 */
export const PUERTOS = { web: 3300, spring: 8091, simulador: 8199 } as const;

export const URL_WEB = `http://localhost:${PUERTOS.web}`;
export const URL_SPRING = `http://localhost:${PUERTOS.spring}`;
export const URL_SIMULADOR = `http://127.0.0.1:${PUERTOS.simulador}`;

/** El backend escribe aquí los correos (`CORREO_PROVEEDOR=ARCHIVO`); las pruebas leen los códigos de este archivo. */
export const RUTA_BUZON = path.resolve(__dirname, '..', '..', 'test-results', 'buzon-correo.jsonl');

const ARCHIVO_ENTORNO = path.resolve(__dirname, '..', '..', '.env.e2e');

function base64(bytes: number): string {
  return randomBytes(bytes).toString('base64');
}

/** Contraseña aleatoria que cumple la política: mayúscula, minúscula, número y carácter especial. */
function passwordAleatoria(): string {
  return `Ej#9${randomBytes(12).toString('hex')}`;
}

export function prepararEntorno(): void {
  if (existsSync(ARCHIVO_ENTORNO)) {
    process.loadEnvFile(ARCHIVO_ENTORNO);
  }
  process.env.JWT_SECRET ??= base64(64);
  process.env.SEGUNDO_FACTOR_CLAVE ??= base64(32);
  process.env.GESTOPAGO_CLAVE_CIFRADO ??= base64(32);
  process.env.GESTOPAGO_VECTOR_CIFRADO ??= base64(16);
  process.env.GESTOPAGO_SERVICE_TOKEN ??= randomBytes(24).toString('hex');
  process.env.SESION_COOKIE_CLAVE ??= base64(32);
  process.env.EJECUTIVO_INICIAL_CORREO ??= 'ejecutivo.e2e@example.test';
  process.env.EJECUTIVO_INICIAL_PASSWORD ??= passwordAleatoria();
  // La de los clientes de prueba también cambia en cada corrida: el repo es público y no guarda contraseñas.
  process.env.E2E_PASSWORD_CLIENTES ??= passwordAleatoria();
}

export function variable(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre} en el entorno de las pruebas funcionales`);
  }
  return valor;
}

export const EJECUTIVO = {
  get correo(): string {
    return variable('EJECUTIVO_INICIAL_CORREO');
  },
  get password(): string {
    return variable('EJECUTIVO_INICIAL_PASSWORD');
  },
};
