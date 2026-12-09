import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest, type NextResponse } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { reiniciarLimites } from '@/servidor/seguridad/limite';
import {
  abrirDesafio,
  abrirDispositivo,
  abrirSesion,
  COOKIE_DESAFIO,
  COOKIE_DISPOSITIVO,
  COOKIE_SESION,
  sellarDesafio,
  sellarDispositivo,
  sellarSesion,
  type DatosDispositivo,
  type DatosSesion,
} from '@/servidor/sesion/cookies';
import { saludSpring } from '../../../pruebas/spring';
import {
  cerrar,
  consultarSesion,
  enviarCodigo,
  iniciar,
  reemplazar,
  registrarActividad,
  verificar,
} from './autenticacion';

const SPRING = 'https://spring.prueba';
const AHORA = new Date('2026-12-05T12:00:00Z').getTime();
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.firma-secreta';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const servidor = setupServer(saludSpring(SPRING));
const llamadas: { ruta: string; cuerpo: unknown; jwt: string | null }[] = [];

const sesionSpring = {
  plataforma: 'WEB',
  dispositivo: 'Chrome en Windows',
  inicio: '2026-12-05T12:00:00Z',
  ultimoUso: '2026-12-05T12:00:00Z',
  expiraMaximo: '2026-12-05T20:00:00Z',
};

function login(rol: 'CLIENTE' | 'EJECUTIVO' = 'CLIENTE') {
  return {
    token: JWT,
    tipo: 'Bearer',
    expiraEn: 900,
    usuario: { id: 1, clienteId: rol === 'CLIENTE' ? 5 : null, rol, correo: 'juan.perez@example.test', activo: true },
    sesion: sesionSpring,
  };
}

const clientes = {
  contenido: [
    {
      id: 5,
      datosPersonales: {
        nombre: 'JUAN',
        apellidoPaterno: 'PEREZ',
        apellidoMaterno: 'LOPEZ',
        fechaNacimiento: '1990-05-15',
        curp: 'PELJ900515HDFRPN07',
        rfc: 'PELJ900515AB1',
        sexo: 'H',
      },
      contacto: { correo: 'juan.perez@example.test', telefonoMovil: '5512345678' },
      activo: true,
      fechaRegistro: '2026-01-01T00:00:00Z',
    },
  ],
  pagina: 0,
  tamanio: 20,
  totalElementos: 1,
  totalPaginas: 1,
};

function spring(ruta: string, status: number, cuerpo: JsonBodyType, encabezados?: Record<string, string>) {
  servidor.use(
    http.post(`${SPRING}${ruta}`, async ({ request }) => {
      const texto = await request.text();
      llamadas.push({ ruta, cuerpo: texto ? JSON.parse(texto) : undefined, jwt: request.headers.get('authorization') });
      return HttpResponse.json(cuerpo, { status, headers: encabezados });
    }),
  );
}

function ok(datos: unknown, mensaje = 'ok') {
  return { codigo: 0, mensaje, datos } as JsonBodyType;
}

function error(tipo: string, mensaje: string, extra: object = {}) {
  return { codigo: 1, tipo, mensaje, ...extra } as JsonBodyType;
}

interface OpcionesPeticion {
  cuerpo?: unknown;
  cookies?: Record<string, string>;
  ip?: string;
  origen?: string;
}

function peticion(ruta: string, op: OpcionesPeticion = {}): NextRequest {
  const encabezados: Record<string, string> = {
    host: 'localhost:3000',
    origin: op.origen ?? 'http://localhost:3000',
    'sec-fetch-site': 'same-origin',
    'x-ventanilla': '1',
    'user-agent': UA,
    'x-forwarded-for': op.ip ?? '203.0.113.10',
    'content-type': 'application/json',
  };
  if (op.cookies) {
    encabezados.cookie = Object.entries(op.cookies)
      .map(([nombre, valor]) => `${nombre}=${valor}`)
      .join('; ');
  }
  return new NextRequest(`http://localhost:3000/api${ruta}`, {
    method: 'POST',
    headers: encabezados,
    body: op.cuerpo === undefined ? undefined : JSON.stringify(op.cuerpo),
  });
}

async function cookieDesafio(metodos: ('CORREO' | 'TOTP' | 'RECUPERACION')[] = ['CORREO']) {
  return {
    [COOKIE_DESAFIO]: await sellarDesafio({
      desafio: 'desafio-123',
      expira: AHORA + 300_000,
      metodos,
      correoEnmascarado: 'ju***@example.test',
    }),
  };
}

async function cookieSesion(cambios: Partial<DatosSesion> = {}) {
  return {
    [COOKIE_SESION]: await sellarSesion({
      jwt: JWT,
      jwtExpira: AHORA + 900_000,
      expiraMaximo: AHORA + 8 * 3_600_000,
      rol: 'CLIENTE',
      nombre: 'Juan Perez',
      correoEnmascarado: 'ju***@example.test',
      totpActivo: true,
      ...cambios,
    }),
  };
}

const LLAVE = 'llave-del-dispositivo-43-caracteres-aaaaaaa';

async function cookieDispositivo(cambios: Partial<DatosDispositivo> = {}) {
  return {
    [COOKIE_DISPOSITIVO]: await sellarDispositivo({
      llave: LLAVE,
      correo: 'juan.perez@example.test',
      vence: AHORA + 12 * 3_600_000,
      ...cambios,
    }),
  };
}

function desafioDeSpring() {
  spring('/auth/login', 200, ok({ desafio: 'desafio-123', metodos: ['CORREO'], expiraEn: 300, correoEnmascarado: 'ju***@example.test' }));
}

function lineaCookie(res: NextResponse, nombre: string): string | undefined {
  return res.headers.getSetCookie().find((linea) => linea.startsWith(`${nombre}=`));
}

function borrada(res: NextResponse, nombre: string): boolean {
  return res.headers.getSetCookie().some((linea) => linea.startsWith(`${nombre}=;`) && /Max-Age=0/i.test(linea));
}

beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  llamadas.length = 0;
  reiniciarLimites();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AHORA);
  vi.stubEnv('API_URL', SPRING);
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 8).toString('base64'));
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

describe('iniciar', () => {
  it('iniciarGuardaElDesafioEnCookieYNoLoDevuelve', async () => {
    spring('/auth/login', 200, ok({ desafio: 'desafio-123', metodos: ['CORREO', 'TOTP'], expiraEn: 300, correoEnmascarado: 'ju***@example.test' }));

    const res = await iniciar(peticion('/auth/login', { cuerpo: { correo: 'juan.perez@example.test', password: 'Segura#2026x' } }));

    expect(res.status).toBe(200);
    const texto = await res.text();
    expect(texto).not.toContain('desafio-123');
    expect(JSON.parse(texto)).toEqual({ metodos: ['CORREO', 'TOTP'], expiraEn: 300, correoEnmascarado: 'ju***@example.test' });
    const desafio = await abrirDesafio(res.cookies.get(COOKIE_DESAFIO)?.value);
    expect(desafio).toEqual({
      desafio: 'desafio-123',
      expira: AHORA + 300_000,
      metodos: ['CORREO', 'TOTP'],
      correoEnmascarado: 'ju***@example.test',
    });
  });

  it('iniciarEnviaPlataformaWebYDispositivo', async () => {
    spring('/auth/login', 200, ok({ desafio: 'd', metodos: ['CORREO'], expiraEn: 300, correoEnmascarado: 'x' }));

    await iniciar(peticion('/auth/login', { cuerpo: { correo: 'juan@example.test', password: 'Segura#2026x', extra: 1 } }));

    expect(llamadas[0]?.cuerpo).toEqual({
      correo: 'juan@example.test',
      password: 'Segura#2026x',
      plataforma: 'WEB',
      dispositivo: 'Chrome en Windows',
    });
    expect(llamadas[0]?.jwt).toBeNull();
  });

  it('credencialesInvalidasSePropaganSinCookie', async () => {
    spring('/auth/login', 401, error('CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos'));

    const res = await iniciar(peticion('/auth/login', { cuerpo: { correo: 'juan@example.test', password: 'mala' } }));

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ codigo: 1, tipo: 'CREDENCIALES_INVALIDAS', mensaje: 'Correo o contraseña incorrectos' });
    expect(res.cookies.get(COOKIE_DESAFIO)).toBeUndefined();
  });

  it('cuerpoQueNoEsJsonResponde400', async () => {
    const req = new NextRequest('http://localhost:3000/api/auth/login', {
      method: 'POST',
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', 'x-ventanilla': '1' },
      body: 'no-json',
    });

    const res = await iniciar(req);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ tipo: 'CUERPO_INVALIDO' });
    expect(llamadas).toHaveLength(0);
  });

  it('otroOrigenSeRechazaSinLlamarASpring', async () => {
    const res = await iniciar(peticion('/auth/login', { cuerpo: {}, origen: 'https://otro.example' }));

    expect(res.status).toBe(403);
    expect(llamadas).toHaveLength(0);
  });
});

describe('verificar y reemplazar', () => {
  it('verificarCreaLaSesionYBorraElDesafio', async () => {
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'TOTP', codigo: '123456' }, cookies: await cookieDesafio(['CORREO', 'TOTP']) }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rol: 'CLIENTE', nombre: 'Juan Perez', destino: '/catalogo' });
    expect(llamadas[0]).toMatchObject({ ruta: '/auth/segundo-factor', cuerpo: { desafio: 'desafio-123', metodo: 'TOTP', codigo: '123456' } });
    expect(llamadas[1]).toMatchObject({ ruta: '/clientes/consulta', jwt: `Bearer ${JWT}` });
    const sesion = await abrirSesion(res.cookies.get(COOKIE_SESION)?.value);
    expect(sesion).toEqual({
      jwt: JWT,
      jwtExpira: AHORA + 900_000,
      expiraMaximo: Date.parse('2026-12-05T20:00:00Z'),
      rol: 'CLIENTE',
      nombre: 'Juan Perez',
      correoEnmascarado: 'ju***@example.test',
      totpActivo: true,
    });
    expect(borrada(res, COOKIE_DESAFIO)).toBe(true);
  });

  it('ejecutivoUsaLaParteLocalDelCorreo', async () => {
    spring('/auth/segundo-factor', 200, ok(login('EJECUTIVO')));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '123456' }, cookies: await cookieDesafio() }));

    expect(await res.json()).toEqual({ rol: 'EJECUTIVO', nombre: 'juan.perez', destino: '/ejecutivo/clientes' });
    expect(llamadas.map((llamada) => llamada.ruta)).toEqual(['/auth/segundo-factor']);
    expect((await abrirSesion(res.cookies.get(COOKIE_SESION)?.value))?.totpActivo).toBe(false);
  });

  it('siLaConsultaDelClienteFallaUsaLaParteLocalDelCorreo', async () => {
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/clientes/consulta', 500, error('ERROR_INTERNO', 'Falla'));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '123456' }, cookies: await cookieDesafio() }));

    expect(res.status).toBe(200);
    expect((await res.json()).nombre).toBe('juan.perez');
  });

  it('sesionActivaDevuelve409ConLaSesionYConservaElDesafio', async () => {
    const sesionActiva = { ...sesionSpring, plataforma: 'MOVIL', dispositivo: 'Pixel 9' };
    spring('/auth/segundo-factor', 409, error('SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva }));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '123456' }, cookies: await cookieDesafio() }));

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ tipo: 'SESION_ACTIVA', sesionActiva });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it('sesionActivaSinDispositivoTambienDevuelve409', async () => {
    // Spring deja el dispositivo vacío si el otro inicio no lo mandó (Postman, Swagger o la app).
    for (const sesionActiva of [{ ...sesionSpring, dispositivo: null }, { ...sesionSpring, dispositivo: undefined }]) {
      spring('/auth/segundo-factor', 409, error('SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva }));

      const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '123456' }, cookies: await cookieDesafio() }));

      expect(res.status).toBe(409);
      expect((await res.json()).sesionActiva).toMatchObject({ plataforma: sesionSpring.plataforma, dispositivo: null });
    }
  });

  it('reemplazarAbreLaSesionNueva', async () => {
    spring('/auth/sesion/reemplazo', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await reemplazar(peticion('/auth/sesion/reemplazo', { cuerpo: {}, cookies: await cookieDesafio() }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rol: 'CLIENTE', nombre: 'Juan Perez', destino: '/catalogo' });
    expect(llamadas[0]).toMatchObject({ ruta: '/auth/sesion/reemplazo', cuerpo: { desafio: 'desafio-123' } });
    expect((await abrirSesion(res.cookies.get(COOKIE_SESION)?.value))?.jwt).toBe(JWT);
    expect(borrada(res, COOKIE_DESAFIO)).toBe(true);
  });

  it('codigoIncorrectoConservaElDesafioYElMensaje', async () => {
    spring('/auth/segundo-factor', 401, error('CODIGO_INVALIDO', 'El código no es correcto. Te quedan 4 intentos.'));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '000000' }, cookies: await cookieDesafio() }));

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ tipo: 'CODIGO_INVALIDO', mensaje: 'El código no es correcto. Te quedan 4 intentos.' });
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it('desafioBloqueadoBorraElDesafio', async () => {
    spring('/auth/segundo-factor', 429, error('DESAFIO_BLOQUEADO', 'Demasiados intentos'));
    const bloqueado = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '0' }, cookies: await cookieDesafio() }));
    expect(bloqueado.status).toBe(429);
    expect(borrada(bloqueado, COOKIE_DESAFIO)).toBe(true);

    spring('/auth/segundo-factor', 401, error('DESAFIO_INVALIDO', 'El desafío venció'));
    const invalido = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '0' }, cookies: await cookieDesafio() }));
    expect(borrada(invalido, COOKIE_DESAFIO)).toBe(true);
  });

  it('sinDesafioResponde401DesafioInvalido', async () => {
    for (const [manejador, ruta] of [
      [verificar, '/auth/segundo-factor'],
      [reemplazar, '/auth/sesion/reemplazo'],
      [enviarCodigo, '/auth/segundo-factor/codigo-correo'],
    ] as const) {
      const res = await manejador(peticion(ruta, { cuerpo: { metodo: 'CORREO', codigo: '1' } }));
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({
        tipo: 'DESAFIO_INVALIDO',
        mensaje: 'Tu verificación venció. Vuelve a ingresar tu correo y contraseña.',
      });
    }
    expect(llamadas).toHaveLength(0);
  });
});

describe('dispositivo recordado', () => {
  const INICIO = { metodos: ['CORREO'], expiraEn: 300, correoEnmascarado: 'ju***@example.test' };
  const credenciales = { correo: 'juan.perez@example.test', password: 'Segura#2026x' };

  it('sinCookieDeDispositivoElIngresoPideCodigoComoAntes', async () => {
    desafioDeSpring();

    const res = await iniciar(peticion('/auth/login', { cuerpo: credenciales }));

    expect(await res.json()).toEqual(INICIO);
    expect(llamadas.map((llamada) => llamada.ruta)).toEqual(['/auth/login']);
  });

  it('conLlaveDelMismoCorreoEntraDirectoYResponde200ConDestino', async () => {
    desafioDeSpring();
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await iniciar(peticion('/auth/login', { cuerpo: credenciales, cookies: await cookieDispositivo() }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ rol: 'CLIENTE', nombre: 'Juan Perez', destino: '/catalogo' });
    expect(llamadas[1]).toEqual({
      ruta: '/auth/segundo-factor',
      cuerpo: { desafio: 'desafio-123', metodo: 'DISPOSITIVO', codigo: LLAVE },
      jwt: null,
    });
    expect((await abrirSesion(res.cookies.get(COOKIE_SESION)?.value))?.jwt).toBe(JWT);
    expect(borrada(res, COOKIE_DESAFIO)).toBe(true);
    expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
  });

  it('elCorreoSeNormalizaAntesDeCompararlo', async () => {
    desafioDeSpring();
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await iniciar(
      peticion('/auth/login', { cuerpo: { ...credenciales, correo: '  Juan.Perez@Example.TEST ' }, cookies: await cookieDispositivo() }),
    );

    expect(res.status).toBe(200);
    expect(llamadas[1]?.cuerpo).toMatchObject({ metodo: 'DISPOSITIVO', codigo: LLAVE });
  });

  it('conLlaveDeOtroCorreoNoLaPrueba', async () => {
    desafioDeSpring();

    const res = await iniciar(
      peticion('/auth/login', { cuerpo: credenciales, cookies: await cookieDispositivo({ correo: 'otra.persona@example.test' }) }),
    );

    expect(await res.json()).toEqual(INICIO);
    expect(llamadas.map((llamada) => llamada.ruta)).toEqual(['/auth/login']);
    expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
  });

  it('conSesionActivaResponde409YConservaElDesafio', async () => {
    const sesionActiva = { ...sesionSpring, plataforma: 'MOVIL', dispositivo: 'Pixel 9' };
    desafioDeSpring();
    spring('/auth/segundo-factor', 409, error('SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva }));

    const res = await iniciar(peticion('/auth/login', { cuerpo: credenciales, cookies: await cookieDispositivo() }));

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ tipo: 'SESION_ACTIVA', sesionActiva });
    expect((await abrirDesafio(res.cookies.get(COOKIE_DESAFIO)?.value))?.desafio).toBe('desafio-123');
    expect(res.cookies.get(COOKIE_SESION)).toBeUndefined();
    expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
  });

  it('conDispositivoNoRecordadoBorraLaCookieYPideCodigo', async () => {
    desafioDeSpring();
    spring('/auth/segundo-factor', 422, error('DISPOSITIVO_NO_RECORDADO', 'Este dispositivo ya no está recordado.'));

    const res = await iniciar(peticion('/auth/login', { cuerpo: credenciales, cookies: await cookieDispositivo() }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(INICIO);
    expect(borrada(res, COOKIE_DISPOSITIVO)).toBe(true);
    expect((await abrirDesafio(res.cookies.get(COOKIE_DESAFIO)?.value))?.desafio).toBe('desafio-123');
  });

  it('siProbarLaLlaveFallaPorTiempoSiguePidiendoCodigoSinBorrarLaCookie', async () => {
    const fallas = [
      () => new HttpResponse('<html>Bad Gateway</html>', { status: 502, headers: { 'Content-Type': 'text/html' } }),
      () => HttpResponse.error(),
      () => HttpResponse.json(error('ERROR_INTERNO', 'Falla'), { status: 500 }),
    ];
    for (const falla of fallas) {
      desafioDeSpring();
      servidor.use(http.post(`${SPRING}/auth/segundo-factor`, falla));

      const res = await iniciar(peticion('/auth/login', { cuerpo: credenciales, cookies: await cookieDispositivo() }));

      expect(res.status).toBe(200);
      expect(await res.json()).toEqual(INICIO);
      expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
      expect((await abrirDesafio(res.cookies.get(COOKIE_DESAFIO)?.value))?.desafio).toBe('desafio-123');
    }
  });

  it('verificarConRecordarCreaLaCookieSelladaHttpOnly', async () => {
    spring('/auth/segundo-factor', 200, ok({ ...login(), dispositivo: { llave: LLAVE, venceEn: 43_200 } }));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await verificar(
      peticion('/auth/segundo-factor', {
        cuerpo: { metodo: 'CORREO', codigo: '123456', recordarDispositivo: true },
        cookies: await cookieDesafio(),
      }),
    );

    expect(res.status).toBe(200);
    expect(await res.text()).not.toContain(LLAVE);
    expect(llamadas[0]?.cuerpo).toEqual({ desafio: 'desafio-123', metodo: 'CORREO', codigo: '123456', recordarDispositivo: true });
    const linea = lineaCookie(res, COOKIE_DISPOSITIVO) ?? '';
    expect(linea).toMatch(/HttpOnly/i);
    expect(linea).toMatch(/Secure/i);
    expect(linea).toMatch(/SameSite=Strict/i);
    expect(linea).not.toContain(LLAVE);
    expect(await abrirDispositivo(res.cookies.get(COOKIE_DISPOSITIVO)?.value)).toEqual({
      llave: LLAVE,
      correo: 'juan.perez@example.test',
      vence: AHORA + 43_200_000,
    });
  });

  it('verificarSinRecordarEnviaFalsoYNoCreaLaCookie', async () => {
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '123456' }, cookies: await cookieDesafio() }));

    expect(llamadas[0]?.cuerpo).toMatchObject({ recordarDispositivo: false });
    expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
  });

  it('reemplazarConDispositivoEnLaRespuestaCreaLaCookie', async () => {
    spring('/auth/sesion/reemplazo', 200, ok({ ...login(), dispositivo: { llave: LLAVE, venceEn: 60 } }));
    spring('/clientes/consulta', 200, ok(clientes));

    const res = await reemplazar(peticion('/auth/sesion/reemplazo', { cuerpo: {}, cookies: await cookieDesafio() }));

    expect((await abrirDispositivo(res.cookies.get(COOKIE_DISPOSITIVO)?.value))?.llave).toBe(LLAVE);
  });

  it('cerrarSesionNoBorraLaCookieDelDispositivo', async () => {
    spring('/auth/sesion/cierre', 200, ok(null));

    const res = await cerrar(
      peticion('/auth/sesion/cierre', { cuerpo: {}, cookies: { ...(await cookieSesion()), ...(await cookieDispositivo()) } }),
    );

    expect(borrada(res, COOKIE_SESION)).toBe(true);
    expect(lineaCookie(res, COOKIE_DISPOSITIVO)).toBeUndefined();
  });
});

describe('enviarCodigo', () => {
  it('enviaElDesafioYDevuelveLosTiempos', async () => {
    spring('/auth/segundo-factor/codigo-correo', 200, ok({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'ju***@example.test' }));

    const res = await enviarCodigo(peticion('/auth/segundo-factor/codigo-correo', { cuerpo: {}, cookies: await cookieDesafio() }));

    expect(await res.json()).toEqual({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'ju***@example.test' });
    expect(llamadas[0]?.cuerpo).toEqual({ desafio: 'desafio-123' });
  });

  it('reenvioDelCodigoReenviaRetryAfter', async () => {
    spring('/auth/segundo-factor/codigo-correo', 429, error('ESPERA_REENVIO', 'Espera para pedir otro código'), { 'Retry-After': '37' });

    const res = await enviarCodigo(peticion('/auth/segundo-factor/codigo-correo', { cuerpo: {}, cookies: await cookieDesafio() }));

    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('37');
    expect(await res.json()).toMatchObject({ tipo: 'ESPERA_REENVIO' });
  });
});

describe('sesión', () => {
  it('cerrarBorraLaCookieAunqueSpringFalle', async () => {
    servidor.use(http.post(`${SPRING}/auth/sesion/cierre`, () => HttpResponse.error()));

    const res = await cerrar(peticion('/auth/sesion/cierre', { cuerpo: {}, cookies: await cookieSesion() }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({});
    expect(borrada(res, COOKIE_SESION)).toBe(true);
  });

  it('cerrarSinSesionNoLlamaASpring', async () => {
    const res = await cerrar(peticion('/auth/sesion/cierre', { cuerpo: {} }));

    expect(res.status).toBe(200);
    expect(llamadas).toHaveLength(0);
  });

  it('consultarSesionAgregaTotpActivo', async () => {
    spring('/auth/sesion/consulta', 200, ok(sesionSpring));

    const res = await consultarSesion(peticion('/auth/sesion/consulta', { cuerpo: {}, cookies: await cookieSesion() }));

    expect(await res.json()).toEqual({ ...sesionSpring, totpActivo: true });
  });

  it('consultarSesionReemplazadaBorraLaCookie', async () => {
    spring('/auth/sesion/consulta', 401, error('SESION_REEMPLAZADA', 'Iniciaste sesión en otro dispositivo'));

    const res = await consultarSesion(peticion('/auth/sesion/consulta', { cuerpo: {}, cookies: await cookieSesion() }));

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ tipo: 'SESION_REEMPLAZADA' });
    expect(borrada(res, COOKIE_SESION)).toBe(true);
  });

  it('actividadLlamaAUnaRutaQueCuentaComoActividad', async () => {
    spring('/cuentas/consulta', 200, ok({ contenido: [], pagina: 0, tamanio: 1, totalElementos: 0, totalPaginas: 0 }));

    const res = await registrarActividad(peticion('/auth/sesion/actividad', { cuerpo: {}, cookies: await cookieSesion() }));

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({});
    expect(llamadas).toEqual([{ ruta: '/cuentas/consulta', cuerpo: { tamanio: 1 }, jwt: `Bearer ${JWT}` }]);
  });
});

describe('protecciones', () => {
  it('ningunaRespuestaContieneElJwt', async () => {
    spring('/auth/login', 200, ok({ desafio: 'd', metodos: ['CORREO'], expiraEn: 300, correoEnmascarado: 'x' }));
    spring('/auth/segundo-factor', 200, ok(login()));
    spring('/auth/sesion/reemplazo', 200, ok(login()));
    spring('/clientes/consulta', 200, ok(clientes));
    spring('/auth/segundo-factor/codigo-correo', 200, ok({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'x' }));
    spring('/auth/sesion/consulta', 200, ok(sesionSpring));
    spring('/cuentas/consulta', 200, ok({ contenido: [], pagina: 0, tamanio: 1, totalElementos: 0, totalPaginas: 0 }));
    spring('/auth/sesion/cierre', 200, ok(null));
    const desafio = await cookieDesafio();
    const sesion = await cookieSesion();

    const respuestas = [
      await iniciar(peticion('/auth/login', { cuerpo: { correo: 'a@b.mx', password: 'x' } })),
      await enviarCodigo(peticion('/auth/segundo-factor/codigo-correo', { cuerpo: {}, cookies: desafio })),
      await verificar(peticion('/auth/segundo-factor', { cuerpo: { metodo: 'CORREO', codigo: '1' }, cookies: desafio })),
      await reemplazar(peticion('/auth/sesion/reemplazo', { cuerpo: {}, cookies: desafio })),
      await consultarSesion(peticion('/auth/sesion/consulta', { cuerpo: {}, cookies: sesion })),
      await registrarActividad(peticion('/auth/sesion/actividad', { cuerpo: {}, cookies: sesion })),
      await cerrar(peticion('/auth/sesion/cierre', { cuerpo: {}, cookies: sesion })),
    ];

    for (const res of respuestas) {
      expect(res.status).toBe(200);
      const encabezados = [...res.headers.entries()].map(([nombre, valor]) => `${nombre}: ${valor}`).join('\n');
      expect(await res.text()).not.toContain(JWT);
      expect(encabezados).not.toContain(JWT);
      expect(encabezados).not.toContain('firma-secreta');
    }
  });

  it('laAutenticacionTieneLimitePorIp', async () => {
    spring('/auth/login', 401, error('CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos'));

    for (let i = 0; i < 20; i++) {
      expect((await iniciar(peticion('/auth/login', { cuerpo: { correo: 'a@b.mx', password: 'x' }, ip: '198.51.100.9' }))).status).toBe(401);
    }
    const bloqueada = await iniciar(peticion('/auth/login', { cuerpo: { correo: 'a@b.mx', password: 'x' }, ip: '198.51.100.9' }));

    expect(bloqueada.status).toBe(429);
    expect(bloqueada.headers.get('retry-after')).toBe('60');
    expect(await bloqueada.json()).toMatchObject({
      tipo: 'DEMASIADAS_SOLICITUDES',
      mensaje: 'Hiciste demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
    });
    expect(llamadas).toHaveLength(20);
  });

  it('elLatidoYLaActividadNoGastanElLimiteDeLosIngresos', async () => {
    // Un salón con 25 pestañas abiertas tras la misma IP pública: cada una manda su latido cada minuto.
    spring('/auth/sesion/consulta', 200, ok(sesionSpring));
    spring('/cuentas/consulta', 200, ok({ contenido: [], pagina: 0, tamanio: 1, totalElementos: 0, totalPaginas: 0 }));
    spring('/auth/login', 401, error('CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos'));
    const sesion = await cookieSesion();

    for (let i = 0; i < 25; i++) {
      expect((await consultarSesion(peticion('/auth/sesion/consulta', { cuerpo: {}, cookies: sesion, ip: '198.51.100.20' }))).status).toBe(200);
      expect((await registrarActividad(peticion('/auth/sesion/actividad', { cuerpo: {}, cookies: sesion, ip: '198.51.100.20' }))).status).toBe(200);
    }

    expect((await iniciar(peticion('/auth/login', { cuerpo: { correo: 'a@b.mx', password: 'x' }, ip: '198.51.100.20' }))).status).toBe(401);
  });

  it('cerrarBorraLaCookieAunqueLaIpAgotoSuLimite', async () => {
    spring('/auth/login', 401, error('CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos'));
    spring('/auth/sesion/cierre', 200, ok(null));
    for (let i = 0; i < 21; i++) {
      await iniciar(peticion('/auth/login', { cuerpo: { correo: 'a@b.mx', password: 'x' }, ip: '198.51.100.30' }));
    }

    const res = await cerrar(peticion('/auth/sesion/cierre', { cuerpo: {}, cookies: await cookieSesion(), ip: '198.51.100.30' }));

    expect(res.status).toBe(200);
    expect(borrada(res, COOKIE_SESION)).toBe(true);
  });
});
