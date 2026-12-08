import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { verificarOrigen } from './origen';

function peticion(encabezados: Record<string, string>, url = 'http://localhost:3000/api/auth/login'): NextRequest {
  return new NextRequest(url, { method: 'POST', headers: encabezados });
}

const validos = {
  host: 'localhost:3000',
  origin: 'http://localhost:3000',
  'sec-fetch-site': 'same-origin',
  'x-ventanilla': '1',
};

describe('verificarOrigen', () => {
  it('mismoOrigenConEncabezadoSePermite', () => {
    expect(verificarOrigen(peticion(validos))).toBeNull();
    const { 'sec-fetch-site': _omitido, ...sinFetchSite } = validos;
    expect(verificarOrigen(peticion(sinFetchSite))).toBeNull();
  });

  it('otroOrigenSeRechaza', () => {
    expect(verificarOrigen(peticion({ ...validos, origin: 'https://malicioso.example' }))).toEqual({
      tipo: 'ORIGEN_NO_PERMITIDO',
      mensaje: 'La solicitud no viene de esta aplicación.',
      errores: [],
    });
    expect(verificarOrigen(peticion({ ...validos, origin: 'http://localhost:3001' }))).not.toBeNull();
    expect(verificarOrigen(peticion({ ...validos, origin: 'null' }))).not.toBeNull();
  });

  it('sinEncabezadoVentanillaSeRechaza', () => {
    const { 'x-ventanilla': _omitido, ...sinEncabezado } = validos;
    expect(verificarOrigen(peticion(sinEncabezado))?.tipo).toBe('ORIGEN_NO_PERMITIDO');
    expect(verificarOrigen(peticion({ ...validos, 'x-ventanilla': '0' }))?.tipo).toBe('ORIGEN_NO_PERMITIDO');
  });

  it('secFetchSiteCrossSiteSeRechaza', () => {
    expect(verificarOrigen(peticion({ ...validos, 'sec-fetch-site': 'cross-site' }))?.tipo).toBe('ORIGEN_NO_PERMITIDO');
    expect(verificarOrigen(peticion({ ...validos, 'sec-fetch-site': 'same-site' }))?.tipo).toBe('ORIGEN_NO_PERMITIDO');
  });

  it('sinOrigenSeRechaza', () => {
    const { origin: _omitido, ...sinOrigen } = validos;
    expect(verificarOrigen(peticion(sinOrigen))?.tipo).toBe('ORIGEN_NO_PERMITIDO');
  });

  it('usaXForwardedHostDetrasDelProxy', () => {
    const detrasDelProxy = {
      ...validos,
      host: 'contenedor-interno:8080',
      'x-forwarded-host': 'ventanilla.up.railway.app',
      origin: 'https://ventanilla.up.railway.app',
    };
    expect(verificarOrigen(peticion(detrasDelProxy, 'http://contenedor-interno:8080/api/auth/login'))).toBeNull();
  });

  it('conVariosProxiesTomaElPrimerHostReenviado', () => {
    // Cada proxy agrega el host que recibió; el primero es el que escribió la persona en el navegador.
    const dosProxies = {
      ...validos,
      host: 'contenedor-interno:8080',
      'x-forwarded-host': 'ventanilla.up.railway.app, balanceador-interno:8080',
      origin: 'https://ventanilla.up.railway.app',
    };
    expect(verificarOrigen(peticion(dosProxies, 'http://contenedor-interno:8080/api/auth/login'))).toBeNull();
    expect(verificarOrigen(peticion({ ...dosProxies, origin: 'https://balanceador-interno:8080' }))).not.toBeNull();
  });
});
