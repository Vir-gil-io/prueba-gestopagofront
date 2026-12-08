import { describe, expect, it } from 'vitest';
import { cierreDeSesion } from './cierreSesion';

describe('cierreDeSesion', () => {
  it('unEmpateCuentaComoLimiteComoEnSpring', () => {
    // 15 min sin uso caen justo en expiraMaximo: Spring revisa primero la duración máxima.
    expect(cierreDeSesion({ ultimoUso: '2026-12-05T17:45:00Z', expiraMaximo: '2026-12-05T18:00:00Z' })).toEqual({
      en: Date.parse('2026-12-05T18:00:00Z'),
      causa: 'LIMITE',
    });
  });

  it('sinFechaDeUltimoUsoLegibleNoHayCierre', () => {
    expect(cierreDeSesion({ ultimoUso: 'ayer', expiraMaximo: '2026-12-05T18:00:00Z' })).toBeNull();
    expect(cierreDeSesion(undefined)).toBeNull();
  });

  it('sinLimiteLegibleSoloCuentaLaInactividad', () => {
    expect(cierreDeSesion({ ultimoUso: '2026-12-05T12:00:00Z', expiraMaximo: '' })).toEqual({
      en: Date.parse('2026-12-05T12:15:00Z'),
      causa: 'INACTIVIDAD',
    });
  });
});
