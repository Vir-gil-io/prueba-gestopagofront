import { delay, http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { esquemaPago } from '@/compartido/contrato/pagos';
import { esquemaSesion } from '@/compartido/contrato/comun';
import { saludSpring } from '../../../pruebas/spring';
import {
  despertarSpring,
  INTENTOS_DESPERTAR,
  llamarSpring,
  olvidarDespertar,
  PAUSA_DESPERTAR_MS,
  TIEMPO_DESPERTAR_MS,
  TIEMPO_SPRING_MS,
} from './spring';

const SPRING = 'https://spring.prueba';
const servidor = setupServer(saludSpring(SPRING));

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

/**
 * Render gratuito duerme Spring tras 15 min sin tráfico y tarda hasta 3 min en despertarlo. Antes de llamarlo, el BFF
 * consulta la salud (con reintentos) con su propia espera; así la llamada real conserva sus 60 s.
 */
describe('despertar Spring', () => {
  const SALUD = `${SPRING}/actuator/health`;
  let llamadas: string[];

  function salud(respuesta: () => Response | Promise<Response> = () => HttpResponse.json({ status: 'UP' })) {
    servidor.use(
      http.get(SALUD, () => {
        llamadas.push('GET /actuator/health');
        return respuesta();
      }),
    );
  }

  function prueba(status = 200, cuerpo: object = { codigo: 0, mensaje: 'ok', datos: null }) {
    servidor.use(
      http.post(`${SPRING}/prueba`, () => {
        llamadas.push('POST /prueba');
        return HttpResponse.json(cuerpo, { status });
      }),
    );
  }

  const llamar = () => llamarSpring('/prueba', { esquema: z.null(), idPeticion: 'p1' });
  const vecesSalud = () => llamadas.filter((llamada) => llamada === 'GET /actuator/health').length;

  beforeEach(() => {
    llamadas = [];
    olvidarDespertar();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-09T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('antesDeLaPrimeraLlamadaConsultaLaSalud', async () => {
    salud();
    prueba();

    const resultado = await llamar();

    expect(resultado.ok).toBe(true);
    expect(llamadas).toEqual(['GET /actuator/health', 'POST /prueba']);
  });

  it('cadaIntentoDeSaludEsperaUnMinutoYLaLlamadaConservaSusSesenta', async () => {
    const espia = vi.spyOn(AbortSignal, 'timeout');
    salud();
    prueba();

    await llamar();

    expect(TIEMPO_DESPERTAR_MS).toBe(60_000);
    expect(espia.mock.calls).toEqual([[60_000], [60_000]]);
  });

  it('conRespuestaDeHaceMenosDeDiezMinutosNoVuelveAConsultar', async () => {
    salud();
    prueba();

    await llamar();
    vi.setSystemTime(new Date('2026-12-09T12:09:59Z'));
    await llamar();

    expect(vecesSalud()).toBe(1);
  });

  it('pasadosDiezMinutosVuelveAConsultar', async () => {
    salud();
    prueba();

    await llamar();
    vi.setSystemTime(new Date('2026-12-09T12:10:00Z'));
    await llamar();

    expect(llamadas).toEqual(['GET /actuator/health', 'POST /prueba', 'GET /actuator/health', 'POST /prueba']);
  });

  it('cadaRespuestaDeSpringRenuevaElPlazoAunqueSeaUnError', async () => {
    salud();
    prueba();
    await llamar();

    vi.setSystemTime(new Date('2026-12-09T12:06:00Z'));
    prueba(422, { codigo: 1, mensaje: 'Datos inválidos', tipo: 'DATOS_INVALIDOS' });
    await llamar();

    vi.setSystemTime(new Date('2026-12-09T12:12:00Z'));
    prueba();
    await llamar();

    expect(vecesSalud()).toBe(1);
  });

  it('llamadasSimultaneasCompartenUnaSolaConsulta', async () => {
    salud(async () => {
      await delay(50);
      return HttpResponse.json({ status: 'UP' });
    });
    prueba();

    await Promise.all([llamar(), llamar(), llamar()]);

    expect(vecesSalud()).toBe(1);
    expect(llamadas.filter((llamada) => llamada === 'POST /prueba')).toHaveLength(3);
  });

  /** Cada intento de salud vence a los 20 ms en lugar de un minuto. */
  function intentosCortos() {
    const original = AbortSignal.timeout.bind(AbortSignal);
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => original(ms === TIEMPO_DESPERTAR_MS ? 20 : ms));
  }

  const lenta = async () => {
    await delay(200);
    return HttpResponse.json({ status: 'UP' });
  };

  it('siLaSaludNoRespondeATiempoLaReintentaHastaQueDespierta', async () => {
    // Render retiene la petición mientras arranca; un intento puede vencer antes de que Spring conteste.
    intentosCortos();
    let intentos = 0;
    salud(() => {
      intentos += 1;
      return intentos < 3 ? lenta() : HttpResponse.json({ status: 'UP' });
    });
    prueba();

    const resultado = await llamar();

    expect(resultado.ok).toBe(true);
    expect(llamadas).toEqual(['GET /actuator/health', 'GET /actuator/health', 'GET /actuator/health', 'POST /prueba']);
  });

  it('trasCuatroIntentosSinRespuestaNoLoLlamaYDevuelve504', async () => {
    intentosCortos();
    salud(lenta);
    prueba();

    const resultado = await llamar();

    expect(resultado).toEqual({
      ok: false,
      status: 504,
      error: { tipo: 'BFF_TIEMPO_AGOTADO', mensaje: 'El servidor tardó demasiado en responder.', errores: [] },
    });
    expect(INTENTOS_DESPERTAR).toBe(4);
    expect(llamadas).toEqual(Array(INTENTOS_DESPERTAR).fill('GET /actuator/health'));
  });

  it('sinConexionFallaEnSeguidaSinReintentarYDevuelve502', async () => {
    // El proxy de Render acepta la conexión aunque la API duerma: un error de conexión es falta de red.
    salud(() => HttpResponse.error());
    prueba();

    const resultado = await llamar();

    expect(resultado).toMatchObject({ ok: false, status: 502, error: { tipo: 'BFF_SIN_CONEXION' } });
    expect(llamadas).toEqual(['GET /actuator/health']);
  });

  const paginaRender = () =>
    new HttpResponse('<html>Service Unavailable</html>', { status: 503, headers: { 'Content-Type': 'text/html' } });

  it('laPaginaDeErrorDeRenderSeReintentaTrasUnaPausa', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    let intentos = 0;
    salud(() => {
      intentos += 1;
      return intentos === 1 ? paginaRender() : HttpResponse.json({ status: 'UP' });
    });
    prueba();

    const pendiente = llamar();
    await vi.advanceTimersByTimeAsync(PAUSA_DESPERTAR_MS - 1);
    expect(llamadas).toEqual(['GET /actuator/health']);
    await vi.advanceTimersByTimeAsync(1);
    const resultado = await pendiente;

    expect(resultado.ok).toBe(true);
    expect(llamadas).toEqual(['GET /actuator/health', 'GET /actuator/health', 'POST /prueba']);
  });

  it('siRenderSigueSinDespertarTrasCuatroIntentosDevuelve502', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    salud(paginaRender);
    prueba();

    const pendiente = llamar();
    await vi.advanceTimersByTimeAsync(PAUSA_DESPERTAR_MS * INTENTOS_DESPERTAR);
    const resultado = await pendiente;

    expect(resultado).toMatchObject({ ok: false, status: 502, error: { tipo: 'BFF_RESPUESTA_INVALIDA' } });
    expect(llamadas).toEqual(Array(INTENTOS_DESPERTAR).fill('GET /actuator/health'));
  });

  it('unaSaludCaidaDeSpringCuentaComoDespierto', async () => {
    // Spring contesta 503 con JSON si una dependencia está caída: el servidor sí despertó.
    salud(() => HttpResponse.json({ status: 'DOWN' }, { status: 503 }));
    prueba();

    const resultado = await llamar();

    expect(resultado.ok).toBe(true);
    expect(llamadas).toEqual(['GET /actuator/health', 'POST /prueba']);
  });

  it('despertarSpringSoloConsultaLaSalud', async () => {
    salud();

    const resultado = await despertarSpring('p1');

    expect(resultado).toEqual({ ok: true });
    expect(llamadas).toEqual(['GET /actuator/health']);
  });
});
