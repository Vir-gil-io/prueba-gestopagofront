import { describe, expect, it } from 'vitest';
import { coincidenciasCurp, CURP_REGEX, digitoVerificadorCurp, validarCurp } from './curp';

describe('CURP', () => {
  it('elDigitoDeLaCurpDePruebaEsSiete', () => {
    expect(digitoVerificadorCurp('PELJ900515HDFRPN0')).toBe('7');
    expect(validarCurp('PELJ900515HDFRPN07')).toEqual({ formato: true, digito: true });
  });

  it('unDigitoIncorrectoSeRechaza', () => {
    expect(validarCurp('PELJ900515HDFRPN08')).toEqual({ formato: true, digito: false });
  });

  it('unaEntidadInexistenteFallaElFormato', () => {
    expect(validarCurp('PELJ900515HXXRPN07').formato).toBe(false);
    expect(CURP_REGEX.test('PELJ900515HXXRPN07')).toBe(false);
  });

  it('aceptaMinusculas', () => {
    expect(validarCurp('pelj900515hdfrpn07')).toEqual({ formato: true, digito: true });
  });

  it('detectaFechaYSexoQueNoCoinciden', () => {
    expect(coincidenciasCurp('PELJ900515HDFRPN07', '1990-05-15', 'H')).toEqual({ fecha: true, sexo: true });
    expect(coincidenciasCurp('PELJ900515HDFRPN07', '1990-05-16', 'M')).toEqual({ fecha: false, sexo: false });
  });

  it('conDatosIncompletosNoSeCompara', () => {
    expect(coincidenciasCurp('PELJ9005', '1990-05-15', 'H')).toEqual({ fecha: null, sexo: null });
    expect(coincidenciasCurp('PELJ900515HDFRPN07', '', '')).toEqual({ fecha: null, sexo: null });
  });

  it('unaLetraEnLaPosicion17IndicaElSiglo2000', () => {
    const base = 'PELJ050515HDFRPNA';
    const curp = base + digitoVerificadorCurp(base);
    expect(validarCurp(curp)).toEqual({ formato: true, digito: true });
    expect(coincidenciasCurp(curp, '2005-05-15', 'H').fecha).toBe(true);
    // Un dígito en la posición 17 sería de 1905.
    expect(coincidenciasCurp('PELJ050515HDFRPN0' + digitoVerificadorCurp('PELJ050515HDFRPN0'), '2005-05-15', 'H').fecha).toBe(false);
  });
});
