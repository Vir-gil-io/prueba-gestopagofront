import { defineConfig, devices } from '@playwright/test';
import { PUERTOS, RUTA_BUZON, URL_SIMULADOR, URL_SPRING, URL_WEB, prepararEntorno, variable } from './e2e/soporte/entorno';

/**
 * Pruebas funcionales de punta a punta: el front compilado (`next start`), el backend real (jar de Spring con H2
 * en memoria y el catálogo de MongoDB) y el simulador de GestoPago. Ninguna venta llega al proveedor real y los
 * correos se escriben en un archivo que las pruebas leen.
 */
prepararEntorno();

const reusar = !process.env.CI;

function entornoSpring(): Record<string, string> {
  const entorno: Record<string, string> = {
    PORT: String(PUERTOS.spring),
    SERVER_PORT: String(PUERTOS.spring),
    JWT_SECRET: variable('JWT_SECRET'),
    SEGUNDO_FACTOR_CLAVE: variable('SEGUNDO_FACTOR_CLAVE'),
    CORREO_PROVEEDOR: 'ARCHIVO',
    CORREO_ARCHIVO_RUTA: RUTA_BUZON,
    CORREO_BANDEJA_INTERVALO_MS: '2000',
    GESTOPAGO_AUTH_URL: URL_SIMULADOR,
    GESTOPAGO_SERVICE_URL: URL_SIMULADOR,
    GESTOPAGO_CLAVE_CIFRADO: variable('GESTOPAGO_CLAVE_CIFRADO'),
    GESTOPAGO_VECTOR_CIFRADO: variable('GESTOPAGO_VECTOR_CIFRADO'),
    GESTOPAGO_SERVICE_TOKEN: variable('GESTOPAGO_SERVICE_TOKEN'),
    // sendTx espera 3 s: el escenario TIMEOUT del simulador responde a los 5 s y el pago queda en verificación.
    GESTOPAGO_TX_READ_TIMEOUT_MS: '3000',
    PAGOS_CONCILIACION_INTERVALO_MS: '5000',
    // Cada cliente nuevo abre su cuenta con saldo: las compras no dependen de que el ejecutivo abone antes.
    ONBOARDING_SALDO_INICIAL: '1000.00',
    EJECUTIVO_INICIAL_CORREO: variable('EJECUTIVO_INICIAL_CORREO'),
    EJECUTIVO_INICIAL_PASSWORD: variable('EJECUTIVO_INICIAL_PASSWORD'),
    WEB_URL: URL_WEB,
  };
  // Vacías no se pasan: Spring leería "" en lugar de su valor por omisión.
  if (process.env.E2E_MONGODB_URI) {
    entorno.MONGODB_URI = process.env.E2E_MONGODB_URI;
  }
  if (process.env.E2E_MONGODB_DATABASE) {
    entorno.MONGODB_DATABASE = process.env.E2E_MONGODB_DATABASE;
  }
  return entorno;
}

export default defineConfig({
  testDir: './e2e',
  // Un solo worker: varias pruebas ingresan con el mismo ejecutivo y la sesión es única por usuario.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: URL_WEB,
    locale: 'es-MX',
    timezoneId: 'America/Mexico_City',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      // E2E_CANAL=chrome (o msedge) usa el navegador instalado en lugar del Chromium que descarga Playwright.
      use: { ...devices['Desktop Chrome'], ...(process.env.E2E_CANAL ? { channel: process.env.E2E_CANAL } : {}) },
    },
  ],
  webServer: [
    {
      name: 'simulador',
      command: `node e2e/simulador-gestopago.mjs ${PUERTOS.simulador}`,
      url: `${URL_SIMULADOR}/authenticate/`,
      reuseExistingServer: reusar,
      env: {
        GESTOPAGO_CLAVE_CIFRADO: variable('GESTOPAGO_CLAVE_CIFRADO'),
        GESTOPAGO_VECTOR_CIFRADO: variable('GESTOPAGO_VECTOR_CIFRADO'),
        GESTOPAGO_SERVICE_TOKEN: variable('GESTOPAGO_SERVICE_TOKEN'),
        SIMULADOR_DEMORA_MS: '5000',
      },
    },
    {
      name: 'spring',
      command: `java -jar "${variable('E2E_BACKEND_JAR')}"`,
      url: `${URL_SPRING}/actuator/health`,
      timeout: 180_000,
      reuseExistingServer: reusar,
      env: entornoSpring(),
    },
    {
      name: 'web',
      command: 'npm run build && npm run start',
      url: `${URL_WEB}/api/salud`,
      timeout: 300_000,
      reuseExistingServer: reusar,
      env: {
        API_URL: URL_SPRING,
        SESION_COOKIE_CLAVE: variable('SESION_COOKIE_CLAVE'),
        PORT: String(PUERTOS.web),
      },
    },
  ],
});
