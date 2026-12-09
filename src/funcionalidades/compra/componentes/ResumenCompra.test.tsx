import { render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { CFE, cuenta, pagina, TELCEL } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago, seleccion } from '../../../../pruebas/pagos';
import { guardarSeleccion } from '../../catalogo/seleccion';
import { ResumenCompra } from './ResumenCompra';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

function pintar() {
  simularBff({
    '/api/cuentas/consulta': () => exito(pagina([cuenta()])),
    '/api/productos/detalle': (cuerpo) => exito(cuerpo?.idServicio === CFE.idServicio ? CFE : TELCEL),
    '/api/pagos': () => exito(pago(), 201),
    '/api/pagos/consulta': () => exito(pagina([])),
  });
  const { Envoltorio } = crearEnvoltorio();
  render(<ResumenCompra />, { wrapper: Envoltorio });
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('ResumenCompra', () => {
  it('sinSeleccionVuelveAlCatalogo', async () => {
    pintar();

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/catalogo'));
  });

  it('muestraLoQueSePagaLaCuentaYElSaldoQueQueda', async () => {
    guardarSeleccion(seleccion());
    pintar();

    const resumen = await screen.findByRole('region', { name: 'Resumen de la compra' });
    expect(within(resumen).getByText('Telcel')).toBeInTheDocument();
    expect(within(resumen).getByText('Telcel $50')).toBeInTheDocument();
    expect(within(resumen).getByText('551 234 5678')).toBeInTheDocument();
    expect(await screen.findByText('Cuenta •••• 4821')).toBeInTheDocument();
    expect(screen.getByText('$1,200.00')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cambiar datos' })).toHaveAttribute('href', '/catalogo/133');
    expect(screen.getByRole('heading', { level: 1, name: 'Confirma tu compra' })).toBeInTheDocument();
  });

  it('pagoDeServicioMuestraReferenciaYComision', async () => {
    guardarSeleccion(
      seleccion({
        idServicio: 166,
        servicio: 'CFE',
        idProducto: 10,
        producto: 'CFE',
        tipoFront: 2,
        datoPago: 'REFERENCIA',
        monto: 250.5,
        comision: 12,
        total: 262.5,
        referencia: 'ABC1234',
        telefono: null,
      }),
    );
    pintar();

    const resumen = await screen.findByRole('region', { name: 'Resumen de la compra' });
    expect(within(resumen).getByText('ABC1234')).toBeInTheDocument();
    expect(within(resumen).getByText('$12.00')).toBeInTheDocument();
    expect(within(resumen).getByText('$262.50')).toBeInTheDocument();
  });
});
