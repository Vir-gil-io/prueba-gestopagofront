import { randomInt } from 'node:crypto';
import { test as base } from '@playwright/test';

/**
 * IP de cliente aleatoria (red privada). El BFF limita `/api/auth/*` a 20 solicitudes por minuto por IP; en la
 * corrida todas las pruebas salen de la misma máquina, así que cada una se presenta como un dispositivo distinto,
 * como ocurre con clientes reales. El límite en sí lo cubren las pruebas unitarias de `limite.ts`.
 */
export function ipAleatoria(): string {
  return `10.${randomInt(256)}.${randomInt(256)}.${randomInt(1, 255)}`;
}

export const test = base.extend({
  // El parámetro se llama `entregar` (no `use`) para que la regla de hooks de React no lo confunda.
  extraHTTPHeaders: async ({}, entregar) => {
    await entregar({ 'X-Forwarded-For': ipAleatoria() });
  },
});

export { expect } from '@playwright/test';
