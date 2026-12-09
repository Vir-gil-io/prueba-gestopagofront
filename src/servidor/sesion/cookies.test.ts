import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  abrirDesafio,
  abrirDispositivo,
  abrirSesion,
  COOKIE_DESAFIO,
  COOKIE_DISPOSITIVO,
  COOKIE_SESION,
  opcionesCookie,
  sellarDesafio,
  sellarDispositivo,
  sellarSesion,
  type DatosDesafio,
  type DatosDispositivo,
  type DatosSesion,
} from './cookies';

const AHORA = new Date('2026-12-05T12:00:00Z').getTime();

const sesion: DatosSesion = {
  jwt: 'cabecera.cuerpo.firma',
  jwtExpira: AHORA + 15 * 60_000,
  expiraMaximo: AHORA + 8 * 3_600_000,
  rol: 'CLIENTE',
  nombre: 'JUAN',
  correoEnmascarado: 'j***@example.test',
  totpActivo: false,
};

const desafio: DatosDesafio = {
  desafio: 'id-del-desafio',
  expira: AHORA + 5 * 60_000,
  metodos: ['CORREO', 'TOTP'],
  correoEnmascarado: 'j***@example.test',
};

const dispositivo: DatosDispositivo = {
  llave: 'llave-del-dispositivo-43-caracteres-aaaaaaa',
  correo: 'juan.perez@example.test',
  vence: AHORA + 12 * 3_600_000,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AHORA);
  vi.stubEnv('API_URL', 'http://localhost:8081');
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 3).toString('base64'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('cookies cifradas', () => {
  it('usanElPrefijoHost', () => {
    expect(COOKIE_SESION).toBe('__Host-ventanilla_sesion');
    expect(COOKIE_DESAFIO).toBe('__Host-ventanilla_desafio');
    expect(COOKIE_DISPOSITIVO).toBe('__Host-ventanilla_dispositivo');
  });

  it('laCookieDelDispositivoNoMuestraLaLlaveYVenceConElla', async () => {
    const valor = await sellarDispositivo(dispositivo);

    expect(valor).not.toContain(dispositivo.llave);
    expect(valor).not.toContain(dispositivo.correo);
    expect(await abrirDispositivo(valor)).toEqual(dispositivo);
    vi.setSystemTime(dispositivo.vence + 1_000);
    expect(await abrirDispositivo(valor)).toBeNull();
  });

  it('unaCookieDeDispositivoNoSirveComoSesionNiComoDesafio', async () => {
    const valor = await sellarDispositivo(dispositivo);

    expect(await abrirSesion(valor)).toBeNull();
    expect(await abrirDesafio(valor)).toBeNull();
    expect(await abrirDispositivo(await sellarSesion(sesion))).toBeNull();
  });

  it('sellarYAbrirDevuelveLosMismosDatos', async () => {
    const valorSesion = await sellarSesion(sesion);
    const valorDesafio = await sellarDesafio(desafio);

    expect(valorSesion).not.toContain(sesion.jwt);
    expect(await abrirSesion(valorSesion)).toEqual(sesion);
    expect(await abrirDesafio(valorDesafio)).toEqual(desafio);
  });

  it('unaCookieAlteradaSeIgnora', async () => {
    const valor = await sellarSesion(sesion);
    const posicion = valor.length - 5;
    const alterada = valor.slice(0, posicion) + (valor[posicion] === 'A' ? 'B' : 'A') + valor.slice(posicion + 1);

    expect(await abrirSesion(alterada)).toBeNull();
    expect(await abrirSesion('basura')).toBeNull();
    expect(await abrirSesion(undefined)).toBeNull();
    expect(await abrirSesion('')).toBeNull();
  });

  it('unaCookieVencidaSeIgnora', async () => {
    const valorSesion = await sellarSesion(sesion);
    const valorDesafio = await sellarDesafio(desafio);

    vi.setSystemTime(desafio.expira + 1_000);
    expect(await abrirDesafio(valorDesafio)).toBeNull();
    expect(await abrirSesion(valorSesion)).not.toBeNull();

    vi.setSystemTime(sesion.expiraMaximo + 1_000);
    expect(await abrirSesion(valorSesion)).toBeNull();
  });

  it('otraLlaveNoPuedeAbrirla', async () => {
    const valor = await sellarSesion(sesion);

    vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 4).toString('base64'));

    expect(await abrirSesion(valor)).toBeNull();
  });

  it('unaCookieDeDesafioNoSirveComoSesion', async () => {
    const valorDesafio = await sellarDesafio(desafio);
    const valorSesion = await sellarSesion(sesion);

    expect(await abrirSesion(valorDesafio)).toBeNull();
    expect(await abrirDesafio(valorSesion)).toBeNull();
  });

  it('opcionesSonHttpOnlySecureYStrict', () => {
    expect(opcionesCookie(sesion.expiraMaximo)).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/',
      expires: new Date(sesion.expiraMaximo),
    });
  });
});
