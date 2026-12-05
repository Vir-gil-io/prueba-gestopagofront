import { describe, expect, it } from 'vitest';
import { contraste } from './contraste';

// Mismos valores que las variables de app/globals.css.
const papel = '#EEF4EF';
const tinta = '#0D3B32';
const atenuado = '#4B6B62';
const sello = '#B42318';
const pendiente = '#B7791F';
const superficie = '#FFFFFF';

describe('contraste', () => {
  it('paresDeTextoCumplenAA', () => {
    expect(contraste(tinta, papel)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(tinta, superficie)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(atenuado, papel)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(atenuado, superficie)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(sello, superficie)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(sello, papel)).toBeGreaterThanOrEqual(4.5);
    // --pendiente solo se usa en bordes, sellos y texto de 18.66 px en negritas o más (texto grande): basta 3:1.
    expect(contraste(pendiente, superficie)).toBeGreaterThanOrEqual(3);
  });

  it('esSimetricoYVaDeUnoAVeintiuno', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contraste('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contraste(tinta, tinta)).toBeCloseTo(1, 5);
  });

  it('rechazaColoresQueNoSonRRGGBB', () => {
    expect(() => contraste('#FFF', '#000000')).toThrow('#RRGGBB');
  });
});
