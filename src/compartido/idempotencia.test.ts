import { describe, expect, it } from 'vitest';
import { AlmacenMemoria } from '../../pruebas/almacen';
import { claveVigente, descartarClave, marcarEnCurso } from './idempotencia';

const FORMATO_BACKEND = /^[A-Za-z0-9-]{8,64}$/;

describe('idempotencia', () => {
  it('mismaFirmaReutilizaLaClave', () => {
    const almacen = new AlmacenMemoria();

    const primera = claveVigente('compra', 'telcel-50', almacen);
    const segunda = claveVigente('compra', 'telcel-50', almacen);

    expect(primera.clave).toMatch(FORMATO_BACKEND);
    expect(segunda.clave).toBe(primera.clave);
    expect(segunda.enCurso).toBe(false);
  });

  it('otraFirmaGeneraOtraClave', () => {
    const almacen = new AlmacenMemoria();
    const primera = claveVigente('compra', 'telcel-50', almacen);
    marcarEnCurso('compra', almacen);

    const otra = claveVigente('compra', 'telcel-100', almacen);

    expect(otra.clave).not.toBe(primera.clave);
    expect(otra.clave).toMatch(FORMATO_BACKEND);
    expect(otra.enCurso).toBe(false);
  });

  it('descartarBorraLaClave', () => {
    const almacen = new AlmacenMemoria();
    const primera = claveVigente('compra', 'telcel-50', almacen);
    marcarEnCurso('compra', almacen);

    descartarClave('compra', almacen);
    const nueva = claveVigente('compra', 'telcel-50', almacen);

    expect(nueva.clave).not.toBe(primera.clave);
    expect(nueva.enCurso).toBe(false);
  });

  it('laClaveSobreviveAUnaRecarga', () => {
    const almacen = new AlmacenMemoria();
    const antes = claveVigente('compra', 'telcel-50', almacen);
    marcarEnCurso('compra', almacen);

    const despues = claveVigente('compra', 'telcel-50', almacen.copia());

    expect(despues).toEqual({ clave: antes.clave, enCurso: true });
  });

  it('unaClaveEnCursoDeHaceMasDeCincoMinutosYaNoSeRetoma', () => {
    // Pasado ese tiempo ya no es una recarga a media compra, sino otra compra con los mismos datos.
    const almacen = new AlmacenMemoria();
    const inicio = Date.parse('2026-12-06T12:00:00Z');
    const anterior = claveVigente('compra', 'telcel-50', almacen, inicio);
    marcarEnCurso('compra', almacen, inicio);

    expect(claveVigente('compra', 'telcel-50', almacen, inicio + 4 * 60_000)).toEqual({ clave: anterior.clave, enCurso: true });
    const nueva = claveVigente('compra', 'telcel-50', almacen, inicio + 5 * 60_000 + 1);
    expect(nueva.enCurso).toBe(false);
    expect(nueva.clave).not.toBe(anterior.clave);
  });

  it('cadaEspacioTieneSuClave', () => {
    const almacen = new AlmacenMemoria();

    const compra = claveVigente('compra', 'misma-firma', almacen);
    const abono = claveVigente('abono', 'misma-firma', almacen);

    expect(abono.clave).not.toBe(compra.clave);
  });
});
