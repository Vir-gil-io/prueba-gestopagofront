import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago, seleccion } from '../../../../pruebas/pagos';
import { guardarSeleccion, leerSeleccion } from '../../catalogo/seleccion';
import { guardarResultado, leerResultado, type ResultadoCompraGuardado } from '../resultado';
import { ResultadoCompra } from './ResultadoCompra';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

const CORREO = 'j•••@gmail.com';

function pintar(resultado: ResultadoCompraGuardado | null) {
  if (resultado) {
    guardarResultado(resultado);
  }
  const { Envoltorio } = crearEnvoltorio();
  render(<ResultadoCompra correoEnmascarado={CORREO} />, { wrapper: Envoltorio });
}

function sello(): HTMLElement {
  const comprobante = screen.getByRole('article', { name: 'Comprobante de pago' });
  const elemento = comprobante.querySelector('[data-estado]');
  if (!(elemento instanceof HTMLElement)) {
    throw new Error('Sin sello');
  }
  return elemento;
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('ResultadoCompra', () => {
  it('aplicadaMuestraSelloYAvisoDeCorreo', async () => {
    pintar({ estado: 'aplicada', mensaje: null, pago: pago(), seleccion: seleccion() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Pago aplicado' })).toBeInTheDocument();
    expect(sello()).toHaveTextContent('APLICADA');
    expect(screen.getByText(`Te enviamos el comprobante a ${CORREO}`)).toBeInTheDocument();
    const comprobante = screen.getByRole('article', { name: 'Comprobante de pago' });
    expect(within(comprobante).getByText('551 234 5678')).toBeInTheDocument();
    expect(within(comprobante).getByText('AUT889120')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver historial' })).toHaveAttribute('href', '/historial');
    expect(screen.getByRole('link', { name: 'Hacer otra compra' })).toHaveAttribute('href', '/catalogo');
  });

  it('pendienteExplicaQueElSaldoNoSeReintegro', async () => {
    simularBff({ '/api/pagos/verificacion': () => exito(pago({ estatus: 'EN_VERIFICACION' })) });
    pintar({ estado: 'pendiente', mensaje: null, pago: pago({ estatus: 'EN_VERIFICACION', numeroAutorizacion: null }), seleccion: seleccion() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Pago en verificación' })).toBeInTheDocument();
    expect(sello()).toHaveTextContent('EN VERIFICACIÓN');
    expect(
      screen.getByText(
        'Tu pago está en verificación con el proveedor. Lo verás en tu historial en cuanto se confirme. Tu saldo no se ha reintegrado porque aún no sabemos el resultado.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(`Te enviamos el comprobante a ${CORREO}`)).not.toBeInTheDocument();
  });

  it('rechazadaExplicaElReintegro', async () => {
    const mensaje =
      'El proveedor rechazó el pago; el monto se reintegró a la cuenta (folio 41). Verifique la referencia, el teléfono y el monto';
    pintar({ estado: 'rechazada', mensaje, pago: null, seleccion: seleccion() });

    expect(await screen.findByRole('heading', { level: 1, name: 'Pago rechazado' })).toBeInTheDocument();
    expect(sello()).toHaveTextContent('RECHAZADA');
    expect(screen.getByText(mensaje)).toBeInTheDocument();
    const comprobante = screen.getByRole('article', { name: 'Comprobante de pago' });
    expect(within(comprobante).getByText('Telcel')).toBeInTheDocument();
    expect(within(comprobante).getByText('Total').nextElementSibling).toHaveTextContent('$50.00');
  });

  it('pendienteQueSeAplicaCambiaElSello', async () => {
    vi.useFakeTimers();
    simularBff({ '/api/pagos/verificacion': () => exito(pago()) });
    pintar({ estado: 'pendiente', mensaje: null, pago: pago({ estatus: 'EN_VERIFICACION', numeroAutorizacion: null }), seleccion: seleccion() });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(sello()).toHaveTextContent('EN VERIFICACIÓN');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });

    expect(sello()).toHaveTextContent('APLICADA');
    expect(screen.getByRole('heading', { level: 1, name: 'Pago aplicado' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Tu pago se aplicó.');
    expect(leerResultado()?.estado).toBe('aplicada');
  });

  it('canjeableMuestraElPin', async () => {
    pintar({
      estado: 'aplicada',
      mensaje: null,
      pago: pago({ telefono: null, pin: '8841-2290-7713', instrucciones: 'Canjéalo en la tienda en línea.' }),
      seleccion: seleccion({ datoPago: 'NINGUNO', telefono: null }),
    });

    expect(await screen.findByText('8841-2290-7713')).toBeInTheDocument();
    expect(screen.getByText('Canjéalo en la tienda en línea.')).toBeInTheDocument();
  });

  it('laCompraTerminadaBorraLaSeleccion', async () => {
    guardarSeleccion(seleccion());
    pintar({ estado: 'aplicada', mensaje: null, pago: pago(), seleccion: seleccion() });

    await screen.findByRole('heading', { level: 1, name: 'Pago aplicado' });
    expect(leerSeleccion()).toBeNull();
  });

  it('sinResultadoGuardadoVaAlHistorial', async () => {
    pintar(null);

    await vi.waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/historial'));
  });
});
