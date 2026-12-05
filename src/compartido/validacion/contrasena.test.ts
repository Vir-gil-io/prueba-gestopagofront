import { describe, expect, it } from 'vitest';
import { cumpleContrasena, requisitosContrasena } from './contrasena';

function pendientes(valor: string): string[] {
  return requisitosContrasena(valor)
    .filter((requisito) => !requisito.cumplido)
    .map((requisito) => requisito.texto);
}

describe('requisitosContrasena', () => {
  it('listaLosSieteRequisitosEnOrden', () => {
    expect(requisitosContrasena('').map((requisito) => requisito.texto)).toEqual([
      'Al menos 8 caracteres',
      'Una letra mayúscula',
      'Una letra minúscula',
      'Un número',
      'Un carácter especial',
      'Sin espacios',
      'Máximo 72 bytes',
    ]);
    expect(pendientes('Secreta#2026')).toEqual([]);
    expect(cumpleContrasena('Secreta#2026')).toBe(true);
  });

  it('cuentaBytesNoCaracteres', () => {
    expect(pendientes('Aa1#' + 'ñ'.repeat(35))).toEqual(['Máximo 72 bytes']);
    expect(pendientes('Aa1#' + 'ñ'.repeat(34))).toEqual([]);
  });

  it('rechazaEspacios', () => {
    expect(pendientes('Secreta #2026')).toEqual(['Sin espacios']);
    expect(cumpleContrasena('Secreta #2026')).toBe(false);
  });

  it('unaCadenaVaciaNoCumpleNingunoSalvoEspaciosYBytes', () => {
    expect(pendientes('')).toEqual([
      'Al menos 8 caracteres',
      'Una letra mayúscula',
      'Una letra minúscula',
      'Un número',
      'Un carácter especial',
    ]);
  });
});
