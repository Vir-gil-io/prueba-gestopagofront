import { afterEach, describe, expect, it, vi } from 'vitest';
import { registrar, type EventoRegistro } from './registro';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('registrar', () => {
  it('escribeUnaLineaJson', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});

    registrar({ nivel: 'info', idPeticion: 'abc', ruta: '/productos/consulta', estado: 200, duracionMs: 12 });

    expect(info).toHaveBeenCalledTimes(1);
    const linea = String(info.mock.calls[0]?.[0]);
    expect(linea).not.toContain('\n');
    expect(JSON.parse(linea)).toMatchObject({
      nivel: 'info',
      idPeticion: 'abc',
      ruta: '/productos/consulta',
      estado: 200,
      duracionMs: 12,
    });
    expect(JSON.parse(linea).fecha).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('soloRegistraLasClavesPermitidas', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const evento = {
      nivel: 'error',
      idPeticion: 'abc',
      ruta: '/pagos',
      estado: 502,
      duracionMs: 30,
      tipo: 'BFF_SIN_CONEXION',
      jwt: 'secreto.jwt.firma',
      cuerpo: { password: 'Segura#2026x' },
    } as EventoRegistro;

    registrar(evento);

    const linea = String(error.mock.calls[0]?.[0]);
    expect(Object.keys(JSON.parse(linea)).sort()).toEqual(
      ['duracionMs', 'estado', 'fecha', 'idPeticion', 'nivel', 'ruta', 'tipo'].sort(),
    );
    expect(linea).not.toContain('secreto');
    expect(linea).not.toContain('Segura');
  });

  it('usaConsoleWarnParaAdvertencias', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    registrar({ nivel: 'warn', idPeticion: 'x', ruta: '/auth/login', estado: 401, duracionMs: 5, tipo: 'CREDENCIALES_INVALIDAS' });

    expect(warn).toHaveBeenCalledTimes(1);
  });
});
