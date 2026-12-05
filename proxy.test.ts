import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COOKIE_SESION, sellarSesion, type DatosSesion } from '@/servidor/sesion/cookies';
import { destinoPorRol } from '@/servidor/seguridad/respuestas';
import { config, proxy } from './proxy';

function sesion(rol: DatosSesion['rol']): DatosSesion {
  const ahora = Date.now();
  return {
    jwt: 'a.b.c',
    jwtExpira: ahora + 15 * 60_000,
    expiraMaximo: ahora + 8 * 3_600_000,
    rol,
    nombre: 'JUAN',
    correoEnmascarado: 'j***@example.test',
    totpActivo: false,
  };
}

async function visitar(ruta: string, rol?: DatosSesion['rol']) {
  const encabezados: Record<string, string> = {};
  if (rol) {
    encabezados.cookie = `${COOKIE_SESION}=${await sellarSesion(sesion(rol))}`;
  }
  return proxy(new NextRequest(`http://localhost:3000${ruta}`, { headers: encabezados }));
}

beforeEach(() => {
  vi.stubEnv('API_URL', 'http://localhost:8081');
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 5).toString('base64'));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('proxy', () => {
  it('paginaProtegidaSinSesionRedirigeAIngresarConSiguiente', async () => {
    for (const ruta of ['/catalogo', '/compra/confirmacion', '/historial/7', '/ejecutivo/clientes', '/seguridad']) {
      const respuesta = await visitar(ruta);
      expect(respuesta.status).toBe(307);
      const destino = new URL(respuesta.headers.get('location') ?? '');
      expect(destino.pathname).toBe('/ingresar');
      expect(destino.searchParams.get('siguiente')).toBe(ruta);
    }
  });

  it('ejecutivoEnCatalogoVaASuPanel', async () => {
    const respuesta = await visitar('/catalogo', 'EJECUTIVO');

    expect(new URL(respuesta.headers.get('location') ?? '').pathname).toBe('/ejecutivo/clientes');
  });

  it('clienteEnEjecutivoVaAlCatalogo', async () => {
    const respuesta = await visitar('/ejecutivo/abonos', 'CLIENTE');

    expect(new URL(respuesta.headers.get('location') ?? '').pathname).toBe('/catalogo');
  });

  it('conSesionIngresarLlevaAlInicioDelRol', async () => {
    expect(new URL((await visitar('/ingresar', 'CLIENTE')).headers.get('location') ?? '').pathname).toBe('/catalogo');
    expect(new URL((await visitar('/registro', 'EJECUTIVO')).headers.get('location') ?? '').pathname).toBe(
      '/ejecutivo/clientes',
    );
    expect((await visitar('/seguridad', 'EJECUTIVO')).headers.get('location')).toBeNull();
    expect((await visitar('/catalogo', 'CLIENTE')).headers.get('location')).toBeNull();
    expect((await visitar('/ingresar')).headers.get('location')).toBeNull();
    expect((await visitar('/catalogos-raros')).headers.get('location')).toBeNull();
  });

  it('cadaPaginaRecibeUnNonceNuevo', async () => {
    const primera = await visitar('/ingresar');
    const segunda = await visitar('/ingresar');
    const csp1 = primera.headers.get('content-security-policy') ?? '';
    const csp2 = segunda.headers.get('content-security-policy') ?? '';

    expect(csp1).toMatch(/'nonce-[A-Za-z0-9+/=]+'/);
    expect(csp1).not.toBe(csp2);
    const nonce = /'nonce-([^']+)'/.exec(csp1)?.[1];
    expect(primera.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
    expect(primera.headers.get('x-middleware-request-content-security-policy')).toBe(csp1);
    expect(primera.headers.get('x-content-type-options')).toBe('nosniff');
    expect(primera.headers.get('x-xss-protection')).toBeNull();
  });

  it('apiNoSeGuardaEnCache', async () => {
    expect((await visitar('/api/salud')).headers.get('cache-control')).toBe('no-store');
    expect((await visitar('/api/pagos')).headers.get('location')).toBeNull();
  });

  it('destinoYMatcher', () => {
    expect(destinoPorRol('CLIENTE')).toBe('/catalogo');
    expect(destinoPorRol('EJECUTIVO')).toBe('/ejecutivo/clientes');
    expect(config.matcher).toEqual(['/((?!_next/static|_next/image|favicon.ico).*)']);
  });
});
