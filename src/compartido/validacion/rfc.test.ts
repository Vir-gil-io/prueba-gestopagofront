import { describe, expect, it } from 'vitest';
import { coincideRfcConFecha, RFC_REGEX } from './rfc';

describe('RFC', () => {
  it('rfcDe13ConOtraFechaSeMarca', () => {
    expect(coincideRfcConFecha('PELJ900515AB1', '1990-05-15')).toBe(true);
    expect(coincideRfcConFecha('PELJ900516AB1', '1990-05-15')).toBe(false);
  });

  it('rfcDe12TambienSeCruzaConLaFechaComoEnElBackend', () => {
    expect(coincideRfcConFecha('PEL900515AB1', '1990-05-15')).toBe(true);
    expect(coincideRfcConFecha('PEL900516AB1', '1990-05-15')).toBe(false);
  });

  it('sinFormatoOFechaNoSeCompara', () => {
    expect(coincideRfcConFecha('PELJ9005', '1990-05-15')).toBeNull();
    expect(coincideRfcConFecha('PELJ900515AB1', '')).toBeNull();
  });

  it('homoclaveTerminaEnAODigito', () => {
    expect(RFC_REGEX.test('PELJ900515ABZ')).toBe(false);
    expect(RFC_REGEX.test('PELJ900515ABA')).toBe(true);
    expect(RFC_REGEX.test('PELJ900515AB1')).toBe(true);
  });
});
