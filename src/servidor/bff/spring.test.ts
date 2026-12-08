import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { esquemaPago } from '@/compartido/contrato/pagos';
import { esquemaSesion } from '@/compartido/contrato/comun';
import { llamarSpring, TIEMPO_SPRING_MS } from './spring';

const SPRING = 'https://spring.prueba';
const servidor = setupServer();

const pagoAplicado = {
  id: 7,
  numeroCuenta: '1234567890',
  idServicio: 133,
  idProducto: 2,
  servicio: 'Telcel',
  producto: 'Telcel $50',
  referencia: null,
  telefono: '5512345678',
  monto: 50,
  comision: 0,
  total: 50,
  estatus: 'APLICADO',
  descripcionEstatus: 'Pago aplicado',
  numeroAutorizacion: '123456',
  pin: null,
  instrucciones: null,
  fechaCreacion: '2026-12-05T12:00:00-06:00',
  fechaResolucion: '2026-12-05T12:00:03-06:00',
};

const sesionActiva = {
  plataforma: 'MOVIL',
  dispositivo: 'Pixel 9',
  inicio: '2026-12-05T11:00:00-06:00',
  ultimoUso: '2026-12-05T11:30:00-06:00',
  expiraMaximo: '2026-12-05T19:00:00-06:00',
};

beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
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

function responder(status: number, cuerpo: unknown, headers?: Record<string, string>) {
  servidor.use(http.post(`${SPRING}/prueba`, () => HttpResponse.json(cuerpo as object, { status, headers })));
}

describe('llamarSpring', () => {
  it('respuestaValidaDevuelveDatosYMensaje', async () => {
    responder(200, { codigo: 0, mensaje: 'Pago consultado', datos: pagoAplicado });

    const resultado = await llamarSpring('/prueba', { esquema: esquemaPago, idPeticion: 'p1' });

    expect(resultado).toEqual({ ok: true, status: 200, mensaje: 'Pago consultado', datos: expect.objectContaining({ id: 7 }) });
  });

  it('enviaBearerSoloSiHayJwt', async () => {
    const encabezados: (string | null)[] = [];
    const cuerpos: string[] = [];
    servidor.use(
      http.post(`${SPRING}/prueba`, async ({ request }) => {
        encabezados.push(request.headers.get('authorization'));
        cuerpos.push(await request.text());
        return HttpResponse.json({ codigo: 0, mensaje: 'ok', datos: null });
      }),
    );

    await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1', jwt: 'a.b.c', cuerpo: { id: 1 } });
    await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p2' });

    expect(encabezados).toEqual(['Bearer a.b.c', null]);
    expect(cuerpos[0]).toBe('{"id":1}');
  });

  it('errorDeSpringConservaTipoMensajeYErroresPorCampo', async () => {
    responder(422, { codigo: 1, mensaje: 'Saldo insuficiente', tipo: 'SALDO_INSUFICIENTE', ruta: '/pagos', fecha: '2026-12-05T12:00:00Z' });
    const saldo = await llamarSpring('/prueba', { esquema: esquemaPago, idPeticion: 'p1' });
    expect(saldo).toEqual({
      ok: false,
      status: 422,
      error: { tipo: 'SALDO_INSUFICIENTE', mensaje: 'Saldo insuficiente', errores: [] },
    });

    responder(400, {
      codigo: 1,
      mensaje: 'Datos inválidos',
      tipo: 'ERROR_VALIDACION',
      errores: [{ campo: 'datosPersonales.curp', mensaje: 'La CURP no es válida' }],
    });
    const validacion = await llamarSpring('/prueba', { esquema: esquemaPago, idPeticion: 'p2' });
    expect(validacion.ok).toBe(false);
    if (!validacion.ok) {
      expect(validacion.error.errores[0]?.campo).toBe('datosPersonales.curp');
    }
  });

  it('conflictoDeSesionActivaIncluyeLaSesion', async () => {
    responder(409, { codigo: 1, mensaje: 'Ya hay una sesión activa', tipo: 'SESION_ACTIVA', sesionActiva });

    const resultado = await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });

    expect(resultado.ok).toBe(false);
    if (!resultado.ok) {
      expect(resultado.error.sesionActiva).toEqual(esquemaSesion.parse(sesionActiva));
    }
  });

  it('respuestaConOtraFormaSeReportaComoInvalida', async () => {
    responder(200, { codigo: 0, mensaje: 'ok', datos: { id: 'no es número', telefono: '5512345678' } });

    const resultado = await llamarSpring('/prueba', { esquema: esquemaPago, idPeticion: 'p1' });

    expect(resultado).toEqual({
      ok: false,
      status: 502,
      error: { tipo: 'BFF_RESPUESTA_INVALIDA', mensaje: 'Recibimos una respuesta que no pudimos interpretar.', errores: [] },
    });
    const lineas = vi.mocked(console.error).mock.calls.map((llamada) => String(llamada[0])).join('\n');
    expect(lineas).toContain('BFF_RESPUESTA_INVALIDA');
    expect(lineas).not.toContain('5512345678');
  });

  it('camposNulosYExtrasNoRompenLaValidacion', async () => {
    responder(200, { codigo: 0, mensaje: 'ok', datos: { ...pagoAplicado, pin: null, campoNuevo: 'x' }, otraCosa: 1 });

    const resultado = await llamarSpring('/prueba', { esquema: esquemaPago, idPeticion: 'p1' });

    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.datos).not.toHaveProperty('campoNuevo');
    }
  });

  it('respuestaQueNoEsJsonSeReportaComoInvalida', async () => {
    servidor.use(
      http.post(`${SPRING}/prueba`, () => new HttpResponse('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } })),
    );

    const resultado = await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });

    expect(resultado).toMatchObject({ ok: false, status: 502, error: { tipo: 'BFF_RESPUESTA_INVALIDA' } });
  });

  it('tiempoAgotadoDevuelve504', async () => {
    servidor.use(
      http.post(`${SPRING}/prueba`, async () => {
        await delay(200);
        return HttpResponse.json({ codigo: 0, mensaje: 'tarde', datos: null });
      }),
    );

    const resultado = await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1', tiempoMs: 50 });

    expect(resultado).toEqual({
      ok: false,
      status: 504,
      error: { tipo: 'BFF_TIEMPO_AGOTADO', mensaje: 'El servidor tardó demasiado en responder.', errores: [] },
    });
  });

  it('springApagadoDevuelve502SinConexion', async () => {
    servidor.use(http.post(`${SPRING}/prueba`, () => HttpResponse.error()));

    const resultado = await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });

    expect(resultado).toEqual({
      ok: false,
      status: 502,
      error: {
        tipo: 'BFF_SIN_CONEXION',
        mensaje: 'No pudimos comunicarnos con el servidor. Revisa tu conexión e inténtalo de nuevo.',
        errores: [],
      },
    });
  });

  it('esperaHastaSesentaSegundosPorOmision', async () => {
    const espia = vi.spyOn(AbortSignal, 'timeout');
    responder(200, { codigo: 0, mensaje: 'ok', datos: null });

    await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });

    expect(TIEMPO_SPRING_MS).toBe(60_000);
    expect(espia).toHaveBeenCalledWith(60_000);
  });

  it('retryAfterSeExpone', async () => {
    responder(429, { codigo: 1, mensaje: 'Espera para reenviar', tipo: 'ESPERA_REENVIO' }, { 'Retry-After': '42' });

    const resultado = await llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });

    expect(resultado).toMatchObject({ ok: false, status: 429, reintentarEnSegundos: 42 });
  });
});
