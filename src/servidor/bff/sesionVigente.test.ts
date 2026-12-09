import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest, NextResponse } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { responderError } from '@/servidor/seguridad/respuestas';
import { abrirSesion, COOKIE_SESION, sellarSesion, type DatosSesion } from '@/servidor/sesion/cookies';
import { saludSpring } from '../../../pruebas/spring';
import type { ResultadoSpring } from './spring';
import { aplicarCookie, conSesion, MARGEN_RENOVACION_MS, type SesionAtendida } from './sesionVigente';

const SPRING = 'https://spring.prueba';
const AHORA = new Date('2026-12-05T12:00:00Z').getTime();
const servidor = setupServer(saludSpring(SPRING));
let renovaciones = 0;

function datosSesion(cambios: Partial<DatosSesion> = {}): DatosSesion {
  return {
    jwt: 'jwt.viejo.firma',
    jwtExpira: AHORA + 10 * 60_000,
    expiraMaximo: AHORA + 8 * 3_600_000,
    rol: 'CLIENTE',
    nombre: 'JUAN',
    correoEnmascarado: 'j***@example.test',
    totpActivo: false,
    ...cambios,
  };
}

async function peticion(sesion?: DatosSesion): Promise<NextRequest> {
  const encabezados: Record<string, string> = {};
  if (sesion) {
    encabezados.cookie = `${COOKIE_SESION}=${await sellarSesion(sesion)}`;
  }
  return new NextRequest('http://localhost:3000/api/pagos/consulta', { method: 'POST', headers: encabezados });
}

const exito: ResultadoSpring<string> = { ok: true, status: 200, mensaje: 'ok', datos: 'datos' };

function renovacionResponde(status: number, cuerpo: object) {
  servidor.use(
    http.post(`${SPRING}/auth/sesion/renovacion`, ({ request }) => {
      renovaciones++;
      expect(request.headers.get('authorization')).toBe('Bearer jwt.viejo.firma');
      return HttpResponse.json(cuerpo, { status });
    }),
  );
}

const loginRenovado = {
  codigo: 0,
  mensaje: 'Sesión renovada',
  datos: {
    token: 'jwt.nuevo.firma',
    tipo: 'Bearer',
    expiraEn: 900,
    usuario: { id: 1, clienteId: 5, rol: 'CLIENTE', correo: 'juan@example.test', activo: true },
    sesion: {
      plataforma: 'WEB',
      dispositivo: 'Chrome',
      inicio: '2026-12-05T11:00:00Z',
      ultimoUso: '2026-12-05T11:58:00Z',
      expiraMaximo: '2026-12-05T19:00:00Z',
    },
  },
};

beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  renovaciones = 0;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AHORA);
  vi.stubEnv('API_URL', SPRING);
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 6).toString('base64'));
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  servidor.resetHandlers();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(() => servidor.close());

function atendida<T>(valor: SesionAtendida<T> | NextResponse): SesionAtendida<T> {
  if (valor instanceof NextResponse) {
    throw new Error(`Se esperaba la acción atendida y llegó ${valor.status}`);
  }
  return valor;
}

describe('conSesion', () => {
  it('sinCookieResponde401SinLlamarASpring', async () => {
    const accion = vi.fn();

    const respuesta = await conSesion(await peticion(), 'SESION', 'p1', accion);

    expect(respuesta).toBeInstanceOf(NextResponse);
    const res = respuesta as NextResponse;
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ codigo: 1, tipo: 'NO_AUTENTICADO', mensaje: 'Ingresa para continuar.' });
    expect(accion).not.toHaveBeenCalled();
  });

  it('rolDistintoResponde403SinLlamarASpring', async () => {
    const accion = vi.fn();

    const respuesta = (await conSesion(await peticion(datosSesion()), 'EJECUTIVO', 'p1', accion)) as NextResponse;

    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toMatchObject({ tipo: 'ACCESO_DENEGADO', mensaje: 'No tienes acceso a esta sección.' });
    expect(accion).not.toHaveBeenCalled();
  });

  it('renuevaElJwtSiLeQuedanMenosDeCincoMinutos', async () => {
    renovacionResponde(200, loginRenovado);
    const accion = vi.fn(async (sesion: DatosSesion) => {
      expect(sesion.jwt).toBe('jwt.nuevo.firma');
      return exito;
    });
    const sesion = datosSesion({ jwtExpira: AHORA + MARGEN_RENOVACION_MS - 1_000 });

    const resultado = atendida(await conSesion(await peticion(sesion), 'CLIENTE', 'p1', accion));

    expect(renovaciones).toBe(1);
    expect(accion).toHaveBeenCalledTimes(1);
    expect(resultado.sesion.jwt).toBe('jwt.nuevo.firma');
    expect(resultado.sesion.jwtExpira).toBe(AHORA + 900_000);
    expect(resultado.cookie).not.toBeNull();
    expect(resultado.cookie).not.toBe('borrar');
    if (resultado.cookie && resultado.cookie !== 'borrar') {
      expect((await abrirSesion(resultado.cookie.valor))?.jwt).toBe('jwt.nuevo.firma');
      const res = aplicarCookie(NextResponse.json({}), resultado.cookie);
      expect(res.headers.get('set-cookie')).toContain(`${COOKIE_SESION}=`);
      expect(res.headers.get('set-cookie')?.toLowerCase()).toContain('httponly');
    }
  });

  it('noRenuevaSiLeQuedanMasDeCincoMinutos', async () => {
    const accion = vi.fn(async () => exito);

    const resultado = atendida(await conSesion(await peticion(datosSesion()), 'SESION', 'p1', accion));

    expect(renovaciones).toBe(0);
    expect(resultado.cookie).toBeNull();
    expect(resultado.resultado).toEqual(exito);
    expect(aplicarCookie(NextResponse.json({}), null).headers.get('set-cookie')).toBeNull();
  });

  it('unaRenovacionRechazadaBorraLaCookie', async () => {
    renovacionResponde(401, { codigo: 1, mensaje: 'Tu sesión expiró', tipo: 'SESION_EXPIRADA' });
    const accion = vi.fn();
    const sesion = datosSesion({ jwtExpira: AHORA + 60_000 });

    const respuesta = (await conSesion(await peticion(sesion), 'SESION', 'p1', accion)) as NextResponse;

    expect(respuesta.status).toBe(401);
    expect(await respuesta.json()).toMatchObject({ tipo: 'SESION_EXPIRADA', mensaje: 'Tu sesión expiró' });
    expect(respuesta.headers.get('set-cookie')).toMatch(/Max-Age=0/i);
    expect(accion).not.toHaveBeenCalled();
  });

  it('unaRenovacionSinConexionUsaElJwtVigente', async () => {
    servidor.use(http.post(`${SPRING}/auth/sesion/renovacion`, () => HttpResponse.error()));
    const accion = vi.fn(async (sesion: DatosSesion) => {
      expect(sesion.jwt).toBe('jwt.viejo.firma');
      return exito;
    });

    const resultado = atendida(
      await conSesion(await peticion(datosSesion({ jwtExpira: AHORA + 60_000 })), 'SESION', 'p1', accion),
    );

    expect(resultado.resultado).toEqual(exito);
    expect(resultado.cookie).toBeNull();
  });

  it('unaRenovacionSinConexionConJwtVencidoDevuelveElError', async () => {
    servidor.use(http.post(`${SPRING}/auth/sesion/renovacion`, () => HttpResponse.error()));
    const accion = vi.fn();

    const respuesta = (await conSesion(
      await peticion(datosSesion({ jwtExpira: AHORA - 1_000 })),
      'SESION',
      'p1',
      accion,
    )) as NextResponse;

    expect(respuesta.status).toBe(502);
    expect(respuesta.headers.get('set-cookie')).toBeNull();
    expect(accion).not.toHaveBeenCalled();
  });

  it('un401DeSpringBorraLaCookieYConservaElMotivo', async () => {
    const rechazo: ResultadoSpring<string> = {
      ok: false,
      status: 401,
      error: { tipo: 'SESION_REEMPLAZADA', mensaje: 'Iniciaste sesión en otro dispositivo.', errores: [] },
    };

    const resultado = atendida(await conSesion(await peticion(datosSesion()), 'SESION', 'p1', async () => rechazo));

    expect(resultado.cookie).toBe('borrar');
    expect(resultado.resultado).toEqual(rechazo);
    const res = aplicarCookie(responderError(401, rechazo.error), resultado.cookie);
    expect(res.headers.get('set-cookie')).toMatch(new RegExp(`${COOKIE_SESION}=;.*Max-Age=0`, 'i'));
    expect(await res.json()).toMatchObject({ tipo: 'SESION_REEMPLAZADA' });
  });

  it('usuarioInactivoBorraLaCookie', async () => {
    const inactivo: ResultadoSpring<string> = {
      ok: false,
      status: 403,
      error: { tipo: 'USUARIO_INACTIVO', mensaje: 'Tu usuario está inactivo.', errores: [] },
    };
    const prohibido: ResultadoSpring<string> = {
      ok: false,
      status: 403,
      error: { tipo: 'ACCESO_DENEGADO', mensaje: 'No permitido.', errores: [] },
    };

    const primero = atendida(await conSesion(await peticion(datosSesion()), 'SESION', 'p1', async () => inactivo));
    const segundo = atendida(await conSesion(await peticion(datosSesion()), 'SESION', 'p2', async () => prohibido));

    expect(primero.cookie).toBe('borrar');
    expect(segundo.cookie).toBeNull();
  });
});
