import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { olvidarDespertar } from '@/servidor/bff/spring';
import { POST } from './route';

const SPRING = 'https://spring.prueba';
const servidor = setupServer();
let consultas = 0;

function salud(respuesta: () => Response = () => HttpResponse.json({ status: 'UP' })) {
  servidor.use(
    http.get(`${SPRING}/actuator/health`, () => {
      consultas += 1;
      return respuesta();
    }),
  );
}

function peticion(encabezados: Record<string, string> = { 'x-ventanilla': '1' }): NextRequest {
  return new NextRequest('http://localhost:3000/api/despertar', {
    method: 'POST',
    headers: {
      host: 'localhost:3000',
      origin: 'http://localhost:3000',
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...encabezados,
    },
    body: '{}',
  });
}

beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  consultas = 0;
  olvidarDespertar();
  vi.stubEnv('API_URL', SPRING);
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 1).toString('base64'));
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  servidor.resetHandlers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
afterAll(() => servidor.close());

describe('POST /api/despertar', () => {
  it('despiertaASpringYRespondeVacio', async () => {
    salud();

    const respuesta = await POST(peticion());

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({});
    expect(consultas).toBe(1);
  });

  it('sinElEncabezadoPropioSeRechazaSinLlamarASpring', async () => {
    salud();

    const respuesta = await POST(peticion({}));

    expect(respuesta.status).toBe(403);
    expect(await respuesta.json()).toMatchObject({ tipo: 'ORIGEN_NO_PERMITIDO' });
    expect(consultas).toBe(0);
  });

  it('siSpringNoContestaDevuelveElErrorDelBff', async () => {
    salud(() => HttpResponse.error());

    const respuesta = await POST(peticion());

    expect(respuesta.status).toBe(502);
    expect(await respuesta.json()).toMatchObject({ tipo: 'BFF_SIN_CONEXION' });
  });
});
