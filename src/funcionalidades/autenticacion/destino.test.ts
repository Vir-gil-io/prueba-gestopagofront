import { describe, expect, it } from 'vitest';
import { destinoSeguro } from './destino';

describe('destinoSeguro', () => {
  it('siguienteExternoSeIgnora', () => {
    expect(destinoSeguro('//malo.com', 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('/\\malo.com', 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('https://malo.com/catalogo', 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('javascript:alert(1)', 'CLIENTE')).toBe('/catalogo');
  });

  it('siguienteDeOtraZonaSeIgnora', () => {
    expect(destinoSeguro('/ejecutivo/clientes', 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('/historial', 'EJECUTIVO')).toBe('/ejecutivo/clientes');
    expect(destinoSeguro('/ingresar', 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('/catalogos', 'CLIENTE')).toBe('/catalogo');
  });

  it('siguienteDeSuZonaSeRespeta', () => {
    expect(destinoSeguro('/historial', 'CLIENTE')).toBe('/historial');
    expect(destinoSeguro('/catalogo/27?monto=50', 'CLIENTE')).toBe('/catalogo/27?monto=50');
    expect(destinoSeguro('/seguridad', 'EJECUTIVO')).toBe('/seguridad');
    expect(destinoSeguro('/ejecutivo/abonos', 'EJECUTIVO')).toBe('/ejecutivo/abonos');
  });

  it('sinSiguienteVaAlInicioDelRol', () => {
    expect(destinoSeguro(null, 'CLIENTE')).toBe('/catalogo');
    expect(destinoSeguro('', 'EJECUTIVO')).toBe('/ejecutivo/clientes');
  });
});
