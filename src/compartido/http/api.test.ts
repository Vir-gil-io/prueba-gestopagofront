import { afterEach, describe, expect, it, vi } from 'vitest';
import { pedir } from './api';
import { ErrorApi } from './ErrorApi';

function respuesta(cuerpo: unknown, status = 200, encabezados: Record<string, string> = {}) {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', ...encabezados } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pedir', () => {
  it('enviaElEncabezadoAntiCsrf', async () => {
    const espia = vi.fn(async () => respuesta({ listo: true }));
    vi.stubGlobal('fetch', espia);

    const datos = await pedir<{ listo: boolean }>('/api/clientes', { correo: 'a@b.mx' });

    expect(datos).toEqual({ listo: true });
    const [url, init] = espia.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/clientes');
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('x-ventanilla')).toBe('1');
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
    expect(init.body).toBe('{"correo":"a@b.mx"}');
  });

  it('errorDelBffSeConvierteEnErrorApi', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        respuesta(
          { codigo: 1, tipo: 'ERROR_VALIDACION', mensaje: 'Revisa los datos', errores: [{ campo: 'contacto.correo', mensaje: 'Correo inválido' }] },
          400,
        ),
      ),
    );

    const error = await pedir('/api/clientes', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({
      status: 400,
      tipo: 'ERROR_VALIDACION',
      message: 'Revisa los datos',
      errores: [{ campo: 'contacto.correo', mensaje: 'Correo inválido' }],
    });
  });

  it('respuestaDeErrorIlegibleSeReportaComoInvalida', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>', { status: 500 })));

    const error = await pedir('/api/pagos', {}).catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 500, tipo: 'RESPUESTA_INVALIDA' });
  });

  it('sinRedLanzaErrorSinConexion', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));

    const error = await pedir('/api/pagos', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ErrorApi);
    expect(error).toMatchObject({ status: 0, tipo: 'SIN_CONEXION', message: 'No hay conexión. Revisa tu red e inténtalo de nuevo.' });
  });

  it('unaCancelacionNoSeConfundeConFaltaDeRed', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new DOMException('Cancelada', 'AbortError'))));

    const error = await pedir('/api/pagos', {}).catch((e: unknown) => e);

    expect(error).not.toBeInstanceOf(ErrorApi);
    expect((error as Error).name).toBe('AbortError');
  });

  it('exponeRetryAfter', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => respuesta({ codigo: 1, tipo: 'ESPERA_REENVIO', mensaje: 'Espera', errores: [] }, 429, { 'Retry-After': '45' })),
    );

    const error = await pedir('/api/auth/codigo-correo').catch((e: unknown) => e);

    expect(error).toMatchObject({ status: 429, reintentarEnSegundos: 45 });
  });
});
