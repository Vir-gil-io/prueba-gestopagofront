import { http, HttpResponse, type JsonBodyType } from 'msw';
import { setupServer } from 'msw/node';
import { NextRequest } from 'next/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { reiniciarLimites } from '@/servidor/seguridad/limite';
import { abrirSesion, COOKIE_SESION, sellarSesion, type DatosSesion } from '@/servidor/sesion/cookies';
import { saludSpring } from '../../../pruebas/spring';
import { atenderRuta, RUTAS_BFF } from './rutas';

const SPRING = 'https://spring.prueba';
const AHORA = new Date('2026-12-05T12:00:00Z').getTime();
const servidor = setupServer(saludSpring(SPRING));
const llamadas: { ruta: string; metodo: string; cuerpo: string; jwt: string | null }[] = [];

function spring(ruta: string, status: number, cuerpo: JsonBodyType, metodo: 'post' | 'patch' = 'post') {
  servidor.use(
    http[metodo](`${SPRING}${ruta}`, async ({ request }) => {
      llamadas.push({ ruta, metodo: request.method, cuerpo: await request.text(), jwt: request.headers.get('authorization') });
      return HttpResponse.json(cuerpo, { status });
    }),
  );
}

async function cookieSesion(rol: DatosSesion['rol'] = 'CLIENTE', cambios: Partial<DatosSesion> = {}) {
  return `${COOKIE_SESION}=${await sellarSesion({
    jwt: 'jwt.de.prueba',
    jwtExpira: AHORA + 900_000,
    expiraMaximo: AHORA + 8 * 3_600_000,
    rol,
    nombre: 'Juan Perez',
    correoEnmascarado: 'ju***@example.test',
    totpActivo: false,
    ...cambios,
  })}`;
}

interface Op {
  cuerpo?: string;
  cookie?: string;
  ip?: string;
  origen?: string;
}

function peticion(clave: string, op: Op = {}): NextRequest {
  const encabezados: Record<string, string> = {
    host: 'localhost:3000',
    origin: op.origen ?? 'http://localhost:3000',
    'x-ventanilla': '1',
    'x-forwarded-for': op.ip ?? '203.0.113.20',
    'content-type': 'application/json',
  };
  if (op.cookie) {
    encabezados.cookie = op.cookie;
  }
  return new NextRequest(`http://localhost:3000/api${clave}`, { method: 'POST', headers: encabezados, body: op.cuerpo ?? '{}' });
}

function segmentos(clave: string): string[] {
  return clave.split('/').filter(Boolean);
}

const pago = {
  id: 9,
  numeroCuenta: '1234567890',
  idServicio: 133,
  idProducto: 2,
  servicio: 'Telcel',
  producto: 'Telcel $50',
  telefono: '5512345678',
  monto: 50,
  comision: 0,
  total: 50,
  estatus: 'PENDIENTE',
  fechaCreacion: '2026-12-05T12:00:00Z',
};

beforeAll(() => servidor.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  llamadas.length = 0;
  reiniciarLimites();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(AHORA);
  vi.stubEnv('API_URL', SPRING);
  vi.stubEnv('SESION_COOKIE_CLAVE', Buffer.alloc(32, 9).toString('base64'));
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

describe('atenderRuta', () => {
  it('rutaNoListadaResponde404SinLlamarASpring', async () => {
    for (const clave of ['/personas', '/usuarios/agregar', '/constructor', '/__proto__']) {
      const res = await atenderRuta(peticion(clave, { cookie: await cookieSesion('EJECUTIVO') }), segmentos(clave));
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({ tipo: 'RUTA_NO_ENCONTRADA', mensaje: 'Esta operación no existe.' });
    }
    expect(llamadas).toHaveLength(0);
  });

  it('sincronizarElCatalogoNoEstaExpuesto', async () => {
    const clave = '/productos/gestopago/sincronizar';

    const res = await atenderRuta(peticion(clave, { cookie: await cookieSesion('EJECUTIVO') }), segmentos(clave));

    expect(res.status).toBe(404);
    expect(llamadas).toHaveLength(0);
    expect(Object.keys(RUTAS_BFF)).not.toContain(clave);
  });

  it('rutaPublicaNoEnviaJwt', async () => {
    spring('/catalogos/paises/consulta', 200, { codigo: 0, mensaje: 'ok', datos: [{ codigo: 'MX', nombre: 'México' }] });

    const res = await atenderRuta(
      peticion('/catalogos/paises/consulta', { cookie: await cookieSesion() }),
      segmentos('/catalogos/paises/consulta'),
    );

    expect(await res.json()).toEqual([{ codigo: 'MX', nombre: 'México' }]);
    expect(llamadas[0]?.jwt).toBeNull();
  });

  it('rutaDeSesionEnviaElJwtYSinSesionResponde401', async () => {
    spring('/cuentas/consulta', 200, { codigo: 0, mensaje: 'ok', datos: { contenido: [], pagina: 0, tamanio: 10, totalElementos: 0, totalPaginas: 0 } });

    const conSesion = await atenderRuta(peticion('/cuentas/consulta', { cookie: await cookieSesion() }), segmentos('/cuentas/consulta'));
    const sinSesion = await atenderRuta(peticion('/cuentas/consulta'), segmentos('/cuentas/consulta'));

    expect(conSesion.status).toBe(200);
    expect(llamadas[0]?.jwt).toBe('Bearer jwt.de.prueba');
    expect(sinSesion.status).toBe(401);
    expect(llamadas).toHaveLength(1);
  });

  it('rutaDeClienteConSesionDeEjecutivoResponde403', async () => {
    const res = await atenderRuta(peticion('/pagos', { cookie: await cookieSesion('EJECUTIVO') }), ['pagos']);
    const abono = await atenderRuta(peticion('/cuentas/abonos', { cookie: await cookieSesion('CLIENTE') }), segmentos('/cuentas/abonos'));

    expect(res.status).toBe(403);
    expect(abono.status).toBe(403);
    expect(llamadas).toHaveLength(0);
  });

  it('pagosEsperaSetentaSegundos', async () => {
    const espia = vi.spyOn(AbortSignal, 'timeout');
    spring('/pagos', 202, { codigo: 0, mensaje: 'Pago en proceso', datos: pago });

    const res = await atenderRuta(peticion('/pagos', { cookie: await cookieSesion(), cuerpo: '{"claveIdempotencia":"abc12345"}' }), ['pagos']);

    expect(RUTAS_BFF['/pagos']?.tiempoMs).toBe(70_000);
    expect(espia).toHaveBeenCalledWith(70_000);
    expect(res.status).toBe(202);
    expect(await res.json()).toMatchObject({ id: 9, estatus: 'PENDIENTE' });
  });

  it('enrolamientoDevuelveQrComoImagenYElSecreto', async () => {
    spring('/auth/totp/enrolamiento', 200, {
      codigo: 0,
      mensaje: 'ok',
      datos: { uriOtpauth: 'otpauth://totp/Ventanilla:juan@example.test?secret=JBSWY3DPEHPK3PXP&issuer=Ventanilla', secreto: 'JBSW Y3DP EHPK 3PXP' },
    });

    const res = await atenderRuta(peticion('/auth/totp/enrolamiento', { cookie: await cookieSesion() }), segmentos('/auth/totp/enrolamiento'));
    const cuerpo = await res.json();

    expect(cuerpo.qr).toMatch(/^data:image\/png;base64,/);
    expect(cuerpo.secreto).toBe('JBSW Y3DP EHPK 3PXP');
    expect(cuerpo).not.toHaveProperty('uriOtpauth');
  });

  it('registroNoDevuelveDatosDeLaCuentaNiDelUsuario', async () => {
    spring('/clientes', 201, {
      codigo: 0,
      mensaje: 'Cliente registrado',
      datos: { cliente: { id: 5 }, cuenta: { numeroCuenta: '1234567890' }, usuario: { id: 1, correo: 'a@b.mx' } },
    });

    const res = await atenderRuta(peticion('/clientes', { cuerpo: '{"password":"Segura#2026x"}' }), ['clientes']);

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ listo: true });
    expect(llamadas[0]?.jwt).toBeNull();
  });

  it('activarTotpActualizaLaCookie', async () => {
    spring('/auth/totp/activacion', 200, { codigo: 0, mensaje: 'ok', datos: { codigos: ['ABCDE-FGHJK'] } });
    spring('/auth/totp/desactivacion', 200, { codigo: 0, mensaje: 'ok', datos: null });

    const activar = await atenderRuta(
      peticion('/auth/totp/activacion', { cookie: await cookieSesion(), cuerpo: '{"codigo":"123456"}' }),
      segmentos('/auth/totp/activacion'),
    );
    expect(await activar.json()).toEqual({ codigos: ['ABCDE-FGHJK'] });
    expect((await abrirSesion(activar.cookies.get(COOKIE_SESION)?.value))?.totpActivo).toBe(true);

    const desactivar = await atenderRuta(
      peticion('/auth/totp/desactivacion', { cookie: await cookieSesion('CLIENTE', { totpActivo: true }), cuerpo: '{"codigo":"123456"}' }),
      segmentos('/auth/totp/desactivacion'),
    );
    expect((await abrirSesion(desactivar.cookies.get(COOKIE_SESION)?.value))?.totpActivo).toBe(false);
  });

  it('activarTotpConCodigoIncorrectoNoTocaLaCookie', async () => {
    spring('/auth/totp/activacion', 422, { codigo: 1, mensaje: 'Código incorrecto', tipo: 'CODIGO_INCORRECTO' });

    const res = await atenderRuta(
      peticion('/auth/totp/activacion', { cookie: await cookieSesion(), cuerpo: '{"codigo":"000000"}' }),
      segmentos('/auth/totp/activacion'),
    );

    expect(res.status).toBe(422);
    expect(res.headers.getSetCookie()).toEqual([]);
  });

  it('rutasDeSeguridadTienenLimitePorIp', async () => {
    spring('/auth/contrasena/cambio', 422, { codigo: 1, mensaje: 'Contraseña actual incorrecta', tipo: 'CONTRASENA_ACTUAL_INCORRECTA' });
    spring('/cuentas/consulta', 200, { codigo: 0, mensaje: 'ok', datos: { contenido: [], pagina: 0, tamanio: 10, totalElementos: 0, totalPaginas: 0 } });
    const cookie = await cookieSesion();

    for (let i = 0; i < 20; i++) {
      await atenderRuta(peticion('/auth/contrasena/cambio', { cookie, ip: '198.51.100.30' }), segmentos('/auth/contrasena/cambio'));
    }
    const bloqueada = await atenderRuta(peticion('/auth/contrasena/cambio', { cookie, ip: '198.51.100.30' }), segmentos('/auth/contrasena/cambio'));
    expect(bloqueada.status).toBe(429);

    for (let i = 0; i < 25; i++) {
      const res = await atenderRuta(peticion('/cuentas/consulta', { cookie, ip: '198.51.100.30' }), segmentos('/cuentas/consulta'));
      expect(res.status).toBe(200);
    }
  });

  it('cuerpoQueNoEsJsonResponde400', async () => {
    const res = await atenderRuta(peticion('/pagos', { cookie: await cookieSesion(), cuerpo: 'esto no es json' }), ['pagos']);
    const arreglo = await atenderRuta(peticion('/pagos', { cookie: await cookieSesion(), cuerpo: '[1,2]' }), ['pagos']);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ tipo: 'CUERPO_INVALIDO' });
    expect(arreglo.status).toBe(400);
    expect(llamadas).toHaveLength(0);
  });

  it('elCuerpoLlegaASpringTalCual', async () => {
    spring('/pagos/consulta', 200, { codigo: 0, mensaje: 'ok', datos: { contenido: [pago], pagina: 0, tamanio: 10, totalElementos: 1, totalPaginas: 1 } });
    const cuerpo = { claveIdempotencia: 'abc12345-xyz', estatus: 'APLICADO', pagina: 2, campoRaro: true };

    await atenderRuta(peticion('/pagos/consulta', { cookie: await cookieSesion(), cuerpo: JSON.stringify(cuerpo) }), segmentos('/pagos/consulta'));

    expect(JSON.parse(llamadas[0]?.cuerpo ?? '')).toEqual(cuerpo);
  });

  it('respuestaNulaSeNormalizaAObjetoVacio', async () => {
    spring('/usuarios/segundo-factor/reinicio', 200, { codigo: 0, mensaje: 'Segundo factor reiniciado', datos: null });

    const res = await atenderRuta(
      peticion('/usuarios/segundo-factor/reinicio', { cookie: await cookieSesion('EJECUTIVO'), cuerpo: '{"clienteId":5}' }),
      segmentos('/usuarios/segundo-factor/reinicio'),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({});
  });

  it('springOmiteDatosNulosYLaRutaSinDatosRespondeObjetoVacio', async () => {
    // RespuestaApi usa @JsonInclude(NON_NULL): con datos nulos Spring no manda la llave.
    spring('/auth/contrasena/cambio', 200, { codigo: 0, mensaje: 'Contraseña actualizada' });
    spring('/auth/contrasena/restablecimiento', 200, { codigo: 0, mensaje: 'Listo, ya puedes entrar con tu nueva contraseña' });

    const cambio = await atenderRuta(
      peticion('/auth/contrasena/cambio', { cookie: await cookieSesion(), cuerpo: '{"actual":"a","nueva":"b"}' }),
      segmentos('/auth/contrasena/cambio'),
    );
    const restablecimiento = await atenderRuta(
      peticion('/auth/contrasena/restablecimiento', { cuerpo: '{"correo":"juan@correo.com","codigo":"123456","nueva":"b"}' }),
      segmentos('/auth/contrasena/restablecimiento'),
    );

    expect(cambio.status).toBe(200);
    expect(await cambio.json()).toEqual({});
    expect(restablecimiento.status).toBe(200);
    expect(await restablecimiento.json()).toEqual({});
  });

  it('respuestaInvalidaDeSpringSeReportaComo502', async () => {
    spring('/pagos/verificacion', 200, { codigo: 0, mensaje: 'ok', datos: { id: 'x' } });

    const res = await atenderRuta(peticion('/pagos/verificacion', { cookie: await cookieSesion(), cuerpo: '{"id":9}' }), segmentos('/pagos/verificacion'));

    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ tipo: 'BFF_RESPUESTA_INVALIDA' });
  });

  it('bajaDeClienteEnviaPatchConActivoFalse', async () => {
    const dadoDeBaja = {
      id: 7,
      datosPersonales: {
        nombre: 'JUAN',
        apellidoPaterno: 'PEREZ',
        fechaNacimiento: '1990-05-15',
        curp: 'PELJ900515HDFRPN07',
        rfc: 'PELJ900515AB1',
        sexo: 'H',
      },
      contacto: { correo: 'juan.perez@example.com', telefonoMovil: '5512345678' },
      activo: false,
      fechaRegistro: '2026-11-01T16:00:00Z',
      fechaBaja: '2026-12-05T12:00:00Z',
    };
    spring('/clientes', 200, { codigo: 0, mensaje: 'Cliente actualizado', datos: dadoDeBaja }, 'patch');

    const res = await atenderRuta(
      peticion('/clientes/baja', { cookie: await cookieSesion('EJECUTIVO'), cuerpo: '{"id":7}' }),
      segmentos('/clientes/baja'),
    );

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: 7, activo: false, fechaBaja: '2026-12-05T12:00:00Z' });
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0]?.metodo).toBe('PATCH');
    expect(llamadas[0]?.jwt).toBe('Bearer jwt.de.prueba');
    expect(JSON.parse(llamadas[0]?.cuerpo ?? '')).toEqual({ id: 7, activo: false });
  });

  it('bajaDeClienteSoloAceptaElIdYSoloAlEjecutivo', async () => {
    const ejecutivo = await cookieSesion('EJECUTIVO');
    for (const cuerpo of ['{}', '{"id":"7"}', '{"id":0}', '{"id":7.5}', '{"id":7,"activo":true}', '{"id":7,"nombre":"OTRO"}']) {
      const res = await atenderRuta(peticion('/clientes/baja', { cookie: ejecutivo, cuerpo }), segmentos('/clientes/baja'));
      expect(res.status, cuerpo).toBe(400);
      expect(await res.json()).toMatchObject({ tipo: 'CUERPO_INVALIDO' });
    }
    const comoCliente = await atenderRuta(
      peticion('/clientes/baja', { cookie: await cookieSesion('CLIENTE'), cuerpo: '{"id":7}' }),
      segmentos('/clientes/baja'),
    );

    expect(comoCliente.status).toBe(403);
    expect(llamadas).toHaveLength(0);
  });

  it('reactivacionDeClienteYDeCuentaEnvianPatch', async () => {
    const activo = {
      id: 7,
      datosPersonales: { nombre: 'JUAN', apellidoPaterno: 'PEREZ', fechaNacimiento: '1990-05-15', curp: 'PELJ900515HDFRPN07', rfc: 'PELJ900515AB1', sexo: 'H' },
      contacto: { correo: 'juan.perez@example.com', telefonoMovil: '5512345678' },
      activo: true,
      fechaRegistro: '2026-11-01T16:00:00Z',
      fechaBaja: null,
    };
    const cuenta = { id: 3, numeroCuenta: '1234564821', clienteId: 7, saldo: 100, estatus: 'ACTIVA', fechaApertura: '2026-11-01T16:00:00Z' };
    spring('/clientes', 200, { codigo: 0, mensaje: 'Cliente actualizado', datos: activo }, 'patch');
    spring('/cuentas', 200, { codigo: 0, mensaje: 'Cuenta actualizada', datos: cuenta }, 'patch');
    const cookie = await cookieSesion('EJECUTIVO');

    const cliente = await atenderRuta(peticion('/clientes/reactivacion', { cookie, cuerpo: '{"id":7}' }), segmentos('/clientes/reactivacion'));
    const deCuenta = await atenderRuta(
      peticion('/cuentas/reactivacion', { cookie, cuerpo: '{"numeroCuenta":"1234564821"}' }),
      segmentos('/cuentas/reactivacion'),
    );

    expect(cliente.status).toBe(200);
    expect(await cliente.json()).toMatchObject({ id: 7, activo: true });
    expect(deCuenta.status).toBe(200);
    expect(await deCuenta.json()).toMatchObject({ numeroCuenta: '1234564821', estatus: 'ACTIVA' });
    expect(llamadas.map(({ ruta, metodo }) => `${metodo} ${ruta}`)).toEqual(['PATCH /clientes', 'PATCH /cuentas']);
    expect(JSON.parse(llamadas[0]?.cuerpo ?? '')).toEqual({ id: 7, activo: true });
    expect(JSON.parse(llamadas[1]?.cuerpo ?? '')).toEqual({ numeroCuenta: '1234564821', estatus: 'ACTIVA' });
  });

  it('reactivacionSoloAceptaElIdentificadorYSoloAlEjecutivo', async () => {
    const ejecutivo = await cookieSesion('EJECUTIVO');
    const invalidas: [string, string][] = [
      ['/clientes/reactivacion', '{"id":7,"activo":false}'],
      ['/clientes/reactivacion', '{"id":-1}'],
      ['/cuentas/reactivacion', '{"numeroCuenta":"123"}'],
      ['/cuentas/reactivacion', '{"numeroCuenta":"1234564821","estatus":"CANCELADA"}'],
    ];
    for (const [clave, cuerpo] of invalidas) {
      const res = await atenderRuta(peticion(clave, { cookie: ejecutivo, cuerpo }), segmentos(clave));
      expect(res.status, `${clave} ${cuerpo}`).toBe(400);
    }
    const comoCliente = await atenderRuta(
      peticion('/cuentas/reactivacion', { cookie: await cookieSesion('CLIENTE'), cuerpo: '{"numeroCuenta":"1234564821"}' }),
      segmentos('/cuentas/reactivacion'),
    );

    expect(comoCliente.status).toBe(403);
    expect(llamadas).toHaveLength(0);
  });

  it('restablecerLaContrasenaEsPublicoYNoEnviaJwt', async () => {
    spring('/auth/contrasena/recuperacion', 200, {
      codigo: 0,
      mensaje: 'Si el correo está registrado, te enviamos un código para restablecer tu contraseña',
      datos: { reenviarEnSegundos: 60, expiraEn: 600 },
    });
    spring('/auth/contrasena/restablecimiento', 200, { codigo: 0, mensaje: 'Listo', datos: null });
    const cuerpo = '{"correo":"juan@correo.com","codigo":"123456","nueva":"Nueva#Clave2026"}';

    const solicitud = await atenderRuta(
      peticion('/auth/contrasena/recuperacion', { cookie: await cookieSesion(), cuerpo: '{"correo":"juan@correo.com"}' }),
      segmentos('/auth/contrasena/recuperacion'),
    );
    const restablecimiento = await atenderRuta(
      peticion('/auth/contrasena/restablecimiento', { cuerpo }),
      segmentos('/auth/contrasena/restablecimiento'),
    );

    expect(await solicitud.json()).toEqual({ reenviarEnSegundos: 60, expiraEn: 600 });
    expect(restablecimiento.status).toBe(200);
    expect(llamadas.map(({ ruta, jwt }) => ({ ruta, jwt }))).toEqual([
      { ruta: '/auth/contrasena/recuperacion', jwt: null },
      { ruta: '/auth/contrasena/restablecimiento', jwt: null },
    ]);
    expect(JSON.parse(llamadas[1]?.cuerpo ?? '{}')).toEqual(JSON.parse(cuerpo));
  });

  it('restablecerLaContrasenaSoloAceptaSusCamposYTieneLimitePorIp', async () => {
    const invalidos = [
      ['/auth/contrasena/recuperacion', '{"correo":"juan@correo.com","rol":"EJECUTIVO"}'],
      ['/auth/contrasena/recuperacion', '{"correo":5}'],
      ['/auth/contrasena/restablecimiento', '{"correo":"juan@correo.com","codigo":"123456"}'],
      ['/auth/contrasena/restablecimiento', '{"correo":"juan@correo.com","codigo":"123456","nueva":"x","usuarioId":1}'],
    ] as const;
    for (const [clave, cuerpo] of invalidos) {
      const res = await atenderRuta(peticion(clave, { cuerpo }), segmentos(clave));
      expect(res.status, cuerpo).toBe(400);
    }
    expect(llamadas).toHaveLength(0);

    spring('/auth/contrasena/recuperacion', 200, { codigo: 0, mensaje: 'ok', datos: { reenviarEnSegundos: 60, expiraEn: 600 } });
    const solicitar = () =>
      atenderRuta(
        peticion('/auth/contrasena/recuperacion', { ip: '198.51.100.40', cuerpo: '{"correo":"a@b.co"}' }),
        segmentos('/auth/contrasena/recuperacion'),
      );
    for (let i = 0; i < 20; i++) {
      expect((await solicitar()).status).toBe(200);
    }
    expect((await solicitar()).status).toBe(429);
  });

  it('todasLasRutasExigenOrigenPropio', async () => {
    const cookie = await cookieSesion('EJECUTIVO');
    for (const clave of Object.keys(RUTAS_BFF)) {
      const res = await atenderRuta(peticion(clave, { cookie, origen: 'https://malicioso.example' }), segmentos(clave));
      expect(res.status, clave).toBe(403);
    }
    expect(llamadas).toHaveLength(0);
  });
});
