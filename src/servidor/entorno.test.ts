import { afterEach, describe, expect, it, vi } from 'vitest';
import { leerEntorno } from './entorno';

const CLAVE_VALIDA = Buffer.alloc(32, 7).toString('base64');

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('leerEntorno', () => {
  it('faltaLaLlaveYElErrorNombraLaVariableSinMostrarValores', () => {
    vi.stubEnv('API_URL', 'https://api.ejemplo.com');
    vi.stubEnv('SESION_COOKIE_CLAVE', '');

    expect(() => leerEntorno()).toThrow('SESION_COOKIE_CLAVE');

    const corta = Buffer.alloc(16, 9).toString('base64');
    vi.stubEnv('SESION_COOKIE_CLAVE', corta);
    let mensaje = '';
    try {
      leerEntorno();
    } catch (error) {
      mensaje = (error as Error).message;
    }
    expect(mensaje).toContain('SESION_COOKIE_CLAVE');
    expect(mensaje).not.toContain(corta);
  });

  it('unaLlaveQueNoMide32BytesSeRechaza', () => {
    vi.stubEnv('API_URL', 'https://api.ejemplo.com');
    vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(31, 1).toString('base64'));
    expect(() => leerEntorno()).toThrow('32 bytes');

    vi.stubEnv('SESION_COOKIE_CLAVE', 'esto no es base64!!');
    expect(() => leerEntorno()).toThrow('SESION_COOKIE_CLAVE');

    vi.stubEnv('SESION_COOKIE_CLAVE', CLAVE_VALIDA);
    expect(leerEntorno().claveCookie).toHaveLength(32);
  });

  it('apiUrlHttpSoloSePermiteEnLocalhost', () => {
    vi.stubEnv('SESION_COOKIE_CLAVE', CLAVE_VALIDA);

    vi.stubEnv('API_URL', 'http://api.ejemplo.com');
    expect(() => leerEntorno()).toThrow('API_URL');

    vi.stubEnv('API_URL', 'http://localhost:8081/');
    expect(leerEntorno().apiUrl).toBe('http://localhost:8081');

    vi.stubEnv('API_URL', 'http://127.0.0.1:8081');
    expect(leerEntorno().apiUrl).toBe('http://127.0.0.1:8081');

    vi.stubEnv('API_URL', 'https://api.onrender.com');
    expect(leerEntorno().apiUrl).toBe('https://api.onrender.com');

    vi.stubEnv('API_URL', '');
    expect(() => leerEntorno()).toThrow('API_URL');

    vi.stubEnv('API_URL', 'no es url');
    expect(() => leerEntorno()).toThrow('API_URL');
  });

  it('quitarLasBarrasFinalesNoSeDisparaConMilesDeBarras', () => {
    vi.stubEnv('SESION_COOKIE_CLAVE', CLAVE_VALIDA);

    vi.stubEnv('API_URL', 'https://api.ejemplo.com///');
    expect(leerEntorno().apiUrl).toBe('https://api.ejemplo.com');

    // Con una expresión que retrocede, 40 000 barras seguidas de otro carácter tardan segundos.
    const larga = `https://api.ejemplo.com${'/'.repeat(40_000)}x`;
    vi.stubEnv('API_URL', larga);
    const inicio = performance.now();
    expect(leerEntorno().apiUrl).toBe(larga);
    expect(performance.now() - inicio).toBeLessThan(200);
  });

  it('importarElModuloNoLeeElEntorno', async () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('SESION_COOKIE_CLAVE', '');
    vi.resetModules();

    const modulo = await import('./entorno');

    expect(typeof modulo.leerEntorno).toBe('function');
    expect(() => modulo.leerEntorno()).toThrow();
  });
});
