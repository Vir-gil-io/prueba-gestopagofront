import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Servicio } from '@/compartido/contrato/catalogo';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { CFE, CONSULTA, cuenta, pagina, REGALO, TELCEL, TESORERIA } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { guardarSeleccion, leerSeleccion } from '../seleccion';
import { DetalleServicio } from './DetalleServicio';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

const SERVICIOS: Servicio[] = [TELCEL, CFE, REGALO, CONSULTA, TESORERIA];

type Rutas = Parameters<typeof simularBff>[0];

function simular(rutas: Rutas = {}) {
  return simularBff({
    '/api/cuentas/consulta': () => exito(pagina([cuenta()])),
    '/api/productos/detalle': (cuerpo) => {
      const encontrado = SERVICIOS.find((candidato) => candidato.idServicio === cuerpo?.idServicio);
      return encontrado ? exito(encontrado) : fallo(404, 'SERVICIO_NO_ENCONTRADO', 'No existe el servicio');
    },
    ...rutas,
  });
}

async function pintar(servicio: Servicio | number) {
  const { Envoltorio } = crearEnvoltorio();
  const id = typeof servicio === 'number' ? servicio : servicio.idServicio;
  render(<DetalleServicio idServicio={id} />, { wrapper: Envoltorio });
  if (typeof servicio !== 'number') {
    await screen.findByRole('heading', { level: 1, name: servicio.servicio });
  }
  return userEvent.setup();
}

function control(etiqueta: string | RegExp): HTMLElement {
  return screen.getByLabelText(etiqueta, { selector: 'input, select, textarea' });
}

async function continuar(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.click(screen.getByRole('button', { name: 'Continuar' }));
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('DetalleServicio', () => {
  it('muestraDescripcionYLeyendaDelProveedor', async () => {
    simular();
    await pintar(CFE);

    expect(screen.getByText(CFE.descripcion)).toBeInTheDocument();
    expect(screen.getByText('Conserva tu comprobante para cualquier aclaracion')).toBeInTheDocument();
  });

  it('recargaPideTelefonoDeDiezDigitos', async () => {
    simular();
    const usuario = await pintar(TELCEL);

    await usuario.click(screen.getByRole('radio', { name: '$50.00' }));
    await usuario.type(control('Número a recargar'), '55123');
    await continuar(usuario);

    expect(await screen.findByText('Escribe los 10 dígitos del número.')).toBeInTheDocument();
    expect(control('Número a recargar')).toHaveFocus();
    expect(enrutador.push).not.toHaveBeenCalled();

    await usuario.type(control('Número a recargar'), '45678');

    expect(control('Número a recargar')).toHaveValue('551 234 5678');
  });

  it('losMontosMuestranElNombreSoloSiDiceAlgoMasQueElPrecio', async () => {
    simular();
    await pintar(TELCEL);

    expect(screen.getByRole('radio', { name: '$20.00' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '$100.00 Paquete 3GB 30 días' })).toBeInTheDocument();
  });

  it('sinElegirMontoLoPide', async () => {
    simular();
    const usuario = await pintar(TELCEL);

    await usuario.type(control('Número a recargar'), '5512345678');
    await continuar(usuario);

    expect(await screen.findByText('Elige un monto.')).toBeInTheDocument();
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('pagoDeServicioPideReferenciaYMontoYMuestraElTotal', async () => {
    simular();
    const usuario = await pintar(CFE);

    await usuario.type(control('Monto a pagar'), '250.50');

    expect(screen.getByText('Comisión')).toBeInTheDocument();
    expect(screen.getByText('$12.00')).toBeInTheDocument();
    expect(screen.getByText('$262.50')).toBeInTheDocument();

    await usuario.type(control('Referencia'), 'ABC 123-4');
    await continuar(usuario);

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/compra/confirmacion'));
    expect(leerSeleccion()).toMatchObject({
      idServicio: 166,
      idProducto: 10,
      tipoFront: 2,
      datoPago: 'REFERENCIA',
      monto: 250.5,
      comision: 12,
      total: 262.5,
      referencia: 'ABC1234',
      telefono: null,
    });
  });

  it('montoDePagoInvalidoSeExplica', async () => {
    simular();
    const usuario = await pintar(CFE);

    await usuario.type(control('Monto a pagar'), '10.555');
    await usuario.type(control('Referencia'), '123');
    await continuar(usuario);

    expect(await screen.findByText('Escribe un monto mayor a cero con hasta dos decimales, por ejemplo 250.50.')).toBeInTheDocument();
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('pagoConVariosConceptosPideElegirUno', async () => {
    simular();
    const usuario = await pintar(TESORERIA);

    await usuario.type(control('Monto a pagar'), '1000');
    await usuario.type(control('Referencia'), '12345');
    await continuar(usuario);

    expect(await screen.findByText('Elige qué vas a pagar.')).toBeInTheDocument();

    await usuario.click(screen.getByRole('radio', { name: /Tenencia/ }));
    await continuar(usuario);

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/compra/confirmacion'));
    expect(leerSeleccion()).toMatchObject({ idProducto: 41, producto: 'Tenencia', monto: 1000, comision: 0, total: 1000 });
  });

  it('canjeableNoPideDato', async () => {
    simular();
    const usuario = await pintar(REGALO);

    expect(screen.getByText('Recibirás tu código en el comprobante.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Número a recargar')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Referencia')).not.toBeInTheDocument();
    // Con un solo monto ya queda elegido.
    expect(screen.getByRole('radio', { name: '$200.00' })).toBeChecked();

    await continuar(usuario);

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/compra/confirmacion'));
    expect(leerSeleccion()).toMatchObject({ idProducto: 20, monto: 200, total: 200, telefono: null, referencia: null });
  });

  it('continuarGuardaLaSeleccionYVaALaConfirmacion', async () => {
    simular();
    const usuario = await pintar(TELCEL);

    await usuario.click(screen.getByRole('radio', { name: '$50.00' }));
    await usuario.type(control('Número a recargar'), '551 234 5678');
    await continuar(usuario);

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/compra/confirmacion'));
    expect(leerSeleccion()).toEqual({
      idServicio: 133,
      servicio: 'Telcel',
      urlLogo: TELCEL.urlLogo,
      idProducto: 2,
      producto: 'Telcel $50',
      tipoFront: 1,
      datoPago: 'TELEFONO',
      monto: 50,
      comision: 0,
      total: 50,
      referencia: null,
      telefono: '5512345678',
    });
  });

  it('alRegresarDeLaConfirmacionConservaLoCapturado', async () => {
    guardarSeleccion({
      idServicio: 133,
      servicio: 'Telcel',
      urlLogo: TELCEL.urlLogo,
      idProducto: 2,
      producto: 'Telcel $50',
      tipoFront: 1,
      datoPago: 'TELEFONO',
      monto: 50,
      comision: 0,
      total: 50,
      referencia: null,
      telefono: '5512345678',
    });
    simular();
    await pintar(TELCEL);

    expect(screen.getByRole('radio', { name: '$50.00' })).toBeChecked();
    expect(control('Número a recargar')).toHaveValue('551 234 5678');
  });

  it('saldoInsuficienteLoAvisaAntesDeContinuar', async () => {
    simular({ '/api/cuentas/consulta': () => exito(pagina([cuenta({ saldo: 30 })])) });
    const usuario = await pintar(TELCEL);

    await usuario.click(screen.getByRole('radio', { name: '$50.00' }));
    await usuario.type(control('Número a recargar'), '5512345678');
    await continuar(usuario);

    expect(await screen.findByText('Tu saldo de $30.00 no alcanza para pagar $50.00.')).toBeInTheDocument();
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('sinCuentaActivaNoPermiteContinuar', async () => {
    simular({ '/api/cuentas/consulta': () => exito(pagina([cuenta({ estatus: 'INACTIVA' })])) });
    await pintar(TELCEL);

    expect(await screen.findByText('Tu cuenta no está activa. Comunícate con tu ejecutivo.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled();
  });

  it('servicioNoDisponibleNoPermiteComprar', async () => {
    simular();
    await pintar(CONSULTA);

    expect(screen.getByText('Este servicio no está disponible para compra por ahora.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Continuar' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al catálogo' })).toHaveAttribute('href', '/catalogo');
  });

  it('servicioInexistenteLoDice', async () => {
    simular();
    await pintar(999);

    expect(await screen.findByText('No encontramos este servicio.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al catálogo' })).toHaveAttribute('href', '/catalogo');
  });
});
