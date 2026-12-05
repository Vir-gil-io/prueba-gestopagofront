import { describe, expect, it } from 'vitest';
import { pago } from '../../../pruebas/pagos';
import { filasComprobante } from './comprobante';

const valorDe = (filas: ReturnType<typeof filasComprobante>, etiqueta: string) =>
  filas.find((fila) => fila.etiqueta === etiqueta)?.valor;

describe('filasComprobante', () => {
  it('enListasLaReferenciaSoloMuestraCuatro', () => {
    const conReferencia = pago({ telefono: null, referencia: '0123456789ABCD', comision: 12, total: 262.5, monto: 250.5 });

    expect(valorDe(filasComprobante(conReferencia, { referenciaCompleta: false }), 'Referencia')).toBe('•••• ABCD');
    expect(valorDe(filasComprobante(conReferencia, { referenciaCompleta: true }), 'Referencia')).toBe('0123456789ABCD');
    expect(valorDe(filasComprobante(pago(), { referenciaCompleta: false }), 'Teléfono')).toBe('•••• 5678');
    expect(valorDe(filasComprobante(pago(), { referenciaCompleta: true }), 'Teléfono')).toBe('55 1234 5678');
  });

  it('muestraImportesAutorizacionFolioYCuentaEnmascarada', () => {
    const filas = filasComprobante(pago({ monto: 250.5, comision: 12, total: 262.5 }), { referenciaCompleta: true });

    expect(filas.map((fila) => fila.etiqueta)).toEqual([
      'Fecha y hora',
      'Servicio',
      'Producto',
      'Teléfono',
      'Monto',
      'Comisión',
      'Total',
      'Autorización',
      'Folio',
      'Cuenta',
    ]);
    expect(valorDe(filas, 'Total')).toBe('$262.50');
    expect(valorDe(filas, 'Comisión')).toBe('$12.00');
    expect(valorDe(filas, 'Autorización')).toBe('AUT889120');
    expect(valorDe(filas, 'Folio')).toBe('41');
    expect(valorDe(filas, 'Cuenta')).toBe('•••• 4821');
    expect(filas.find((fila) => fila.etiqueta === 'Total')?.datos).toBe(true);
  });

  it('pinEInstruccionesSoloSiExisten', () => {
    const sinPin = filasComprobante(pago(), { referenciaCompleta: true });
    const conPin = filasComprobante(
      pago({ telefono: null, pin: '8841-2290-7713', instrucciones: 'Canjéalo en la tienda en línea.' }),
      { referenciaCompleta: true },
    );

    expect(sinPin.map((fila) => fila.etiqueta)).not.toContain('PIN');
    expect(sinPin.map((fila) => fila.etiqueta)).not.toContain('Instrucciones');
    expect(valorDe(conPin, 'PIN')).toBe('8841-2290-7713');
    expect(valorDe(conPin, 'Instrucciones')).toBe('Canjéalo en la tienda en línea.');
    expect(conPin.map((fila) => fila.etiqueta)).not.toContain('Teléfono');
  });

  it('sinAutorizacionNoMuestraLaFila', () => {
    const pendiente = filasComprobante(pago({ estatus: 'EN_VERIFICACION', numeroAutorizacion: null }), {
      referenciaCompleta: true,
    });

    expect(pendiente.map((fila) => fila.etiqueta)).not.toContain('Autorización');
  });
});
