import { describe, expect, it } from 'vitest';
import { enmascararFinal } from './enmascarar';
import { formatearFechaHora, formatearHora } from './fechas';
import { aCentavos, formatearMonto, sumarMontos } from './montos';
import { agruparTelefono, formatearTelefono } from './telefono';
import { sinAcentos } from './texto';

describe('montos', () => {
  it('formateaPesosMexicanos', () => {
    expect(formatearMonto(1000)).toBe('$1,000.00');
    expect(formatearMonto(50)).toBe('$50.00');
    expect(formatearMonto(0.5)).toBe('$0.50');
    expect(formatearMonto(1234567.891)).toBe('$1,234,567.89');
  });

  it('sumaSinErroresDeRedondeo', () => {
    expect(sumarMontos(0.1, 0.2)).toBe(0.3);
    expect(sumarMontos(99.99, 0.01)).toBe(100);
    expect(sumarMontos()).toBe(0);
    expect(aCentavos(19.99)).toBe(1999);
  });
});

describe('fechas', () => {
  it('muestraLaHoraDeMexico', () => {
    expect(formatearFechaHora('2026-12-04T16:42:00Z')).toContain('10:42');
    expect(formatearFechaHora('2026-12-04T16:42:00Z')).toContain('2026');
    expect(formatearHora('2026-12-04T16:42:00Z')).toBe('10:42');
  });
});

describe('enmascarar', () => {
  it('dejaVisiblesLosUltimosCuatro', () => {
    expect(enmascararFinal('1234567890')).toBe('•••• 7890');
    expect(enmascararFinal('ABC123456', 3)).toBe('•••• 456');
  });

  it('valorCortoSeOcultaCompleto', () => {
    expect(enmascararFinal('1234')).toBe('••••');
    expect(enmascararFinal('')).toBe('••••');
  });
});

describe('telefono', () => {
  it('agrupaDiezDigitos', () => {
    expect(formatearTelefono('5512345678')).toBe('551 234 5678');
    expect(formatearTelefono('12345')).toBe('12345');
  });
});

describe('agruparTelefono', () => {
  it('agrupaTresTresCuatroMientrasSeEscribe', () => {
    expect(agruparTelefono('55')).toBe('55');
    expect(agruparTelefono('551')).toBe('551');
    expect(agruparTelefono('5512')).toBe('551 2');
    expect(agruparTelefono('551234')).toBe('551 234');
    expect(agruparTelefono('5512345')).toBe('551 234 5');
    expect(agruparTelefono('5512345678')).toBe('551 234 5678');
  });
});

describe('sinAcentos', () => {
  it('quitaAcentosYUnificaApostrofos', () => {
    expect(sinAcentos('  Côte d’Ivoire ')).toBe("cote d'ivoire");
    expect(sinAcentos('PERÚ')).toBe('peru');
    expect(sinAcentos('Ñuñoa')).toBe('nunoa');
  });
});
