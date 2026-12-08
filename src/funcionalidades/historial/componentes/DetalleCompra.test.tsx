import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { pagina } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago } from '../../../../pruebas/pagos';
import { DetalleCompra } from './DetalleCompra';

const CORREO = 'j•••@gmail.com';

const REGALO = pago({
  id: 57,
  idServicio: 310,
  servicio: 'Google Play',
  producto: 'Google Play $100',
  telefono: null,
  referencia: 'GIFT0012345678',
  monto: 100,
  total: 100,
  numeroAutorizacion: 'AUT445566',
  pin: '7F3K-9Q2M-XL5P',
  instrucciones: 'Canjéalo en play.google.com/redeem.',
});

function pintar(idPago: number) {
  const { Envoltorio } = crearEnvoltorio();
  render(<DetalleCompra idPago={idPago} correoEnmascarado={CORREO} />, { wrapper: Envoltorio });
}

describe('DetalleCompra', () => {
  it('detalleMuestraReferenciaCompletaYPin', async () => {
    const bff = simularBff({ '/api/pagos/consulta': () => exito(pagina([REGALO], { tamanio: 1 })) });
    pintar(57);

    const comprobante = await screen.findByRole('article', { name: 'Comprobante de pago' });

    expect(bff.llamadasA('/api/pagos/consulta')[0]?.cuerpo).toEqual({ id: 57, estatus: 'APLICADO', pagina: 0, tamanio: 1 });
    expect(comprobante.querySelector('[data-estado]')).toHaveTextContent('APLICADA');
    expect(within(comprobante).getByText('GIFT0012345678')).toBeInTheDocument();
    expect(within(comprobante).getByText('7F3K-9Q2M-XL5P')).toBeInTheDocument();
    expect(within(comprobante).getByText('Canjéalo en play.google.com/redeem.')).toBeInTheDocument();
    expect(within(comprobante).getByText('AUT445566')).toBeInTheDocument();
    expect(screen.getByText(`Te enviamos el comprobante a ${CORREO}`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/historial');
  });

  it('compraInexistenteLoDice', async () => {
    simularBff({ '/api/pagos/consulta': () => exito(pagina([], { tamanio: 1 })) });
    pintar(999);

    expect(await screen.findByRole('heading', { name: 'No encontramos esta compra en tu historial.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver historial' })).toHaveAttribute('href', '/historial');
    expect(screen.queryByRole('article', { name: 'Comprobante de pago' })).not.toBeInTheDocument();
  });

  it('unaCompraNoAplicadaNoSeMuestra', async () => {
    simularBff({ '/api/pagos/consulta': () => exito(pagina([pago({ estatus: 'RECHAZADO' })], { tamanio: 1 })) });
    pintar(41);

    expect(await screen.findByRole('heading', { name: 'No encontramos esta compra en tu historial.' })).toBeInTheDocument();
  });
});
