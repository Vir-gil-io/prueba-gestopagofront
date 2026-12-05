import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKIE_SESION, sellarSesion, type DatosSesion } from './cookies';
import { exigirSesion } from './exigirSesion';

const galletas = vi.hoisted(() => ({ valores: new Map<string, string>() }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (nombre: string) => (galletas.valores.has(nombre) ? { name: nombre, value: galletas.valores.get(nombre) } : undefined),
  }),
}));

// redirect() de Next lanza para cortar el render; aquí se imita con un error que lleva el destino.
vi.mock('next/navigation', () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT ${destino}`);
  },
}));

const AHORA = Date.now();

function sesion(cambios: Partial<DatosSesion> = {}): DatosSesion {
  return {
    jwt: 'cabecera.cuerpo.firma',
    jwtExpira: AHORA + 15 * 60_000,
    expiraMaximo: AHORA + 8 * 3_600_000,
    rol: 'CLIENTE',
    nombre: 'Juan Pérez',
    correoEnmascarado: 'j***@example.test',
    totpActivo: false,
    ...cambios,
  };
}

beforeEach(() => {
  galletas.valores.clear();
  vi.stubEnv('API_URL', 'http://localhost:8081');
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 3).toString('base64'));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('exigirSesion', () => {
  it('sinCookieMandaAlIngreso', async () => {
    await expect(exigirSesion('CLIENTE')).rejects.toThrow('REDIRECT /ingresar');
  });

  it('cookieAlteradaMandaAlIngreso', async () => {
    galletas.valores.set(COOKIE_SESION, 'no-es-una-cookie-valida');

    await expect(exigirSesion()).rejects.toThrow('REDIRECT /ingresar');
  });

  it('otroRolVaASuPropioInicio', async () => {
    galletas.valores.set(COOKIE_SESION, await sellarSesion(sesion({ rol: 'EJECUTIVO' })));

    await expect(exigirSesion('CLIENTE')).rejects.toThrow('REDIRECT /ejecutivo/clientes');
  });

  it('conElRolCorrectoDevuelveLaSesion', async () => {
    galletas.valores.set(COOKIE_SESION, await sellarSesion(sesion()));

    await expect(exigirSesion('CLIENTE')).resolves.toMatchObject({ rol: 'CLIENTE', nombre: 'Juan Pérez' });
  });

  it('sinRolAceptaCualquieraConSesion', async () => {
    galletas.valores.set(COOKIE_SESION, await sellarSesion(sesion({ rol: 'EJECUTIVO' })));

    await expect(exigirSesion()).resolves.toMatchObject({ rol: 'EJECUTIVO' });
  });
});
