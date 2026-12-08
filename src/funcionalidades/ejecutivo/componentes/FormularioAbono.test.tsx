import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { cuenta, movimiento } from '../../../../pruebas/ejecutivo';
import { FormularioAbono } from './FormularioAbono';

const RUTA = '/api/cuentas/abonos';

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<FormularioAbono cuenta={cuenta()} nombreCliente="Juan Perez Lopez" />, { wrapper: Envoltorio });
  return userEvent.setup();
}

async function llenar(usuario: ReturnType<typeof userEvent.setup>, monto: string, concepto = 'Depósito en ventanilla') {
  await usuario.type(screen.getByLabelText('Monto'), monto);
  if (concepto) {
    await usuario.type(screen.getByLabelText('Concepto'), concepto);
  }
}

afterEach(() => {
  sessionStorage.clear();
});

describe('FormularioAbono', () => {
  it('abonoMuestraLaVistaPrevia', async () => {
    simularBff({});
    const usuario = pintar();

    await llenar(usuario, '50', '');

    const vista = screen.getByRole('group', { name: 'Vista previa del abono' });
    expect(within(vista).getByText('Saldo actual').nextElementSibling).toHaveTextContent('$100.00');
    expect(within(vista).getByText('Abono').nextElementSibling).toHaveTextContent('$50.00');
    expect(within(vista).getByText('Saldo resultante').nextElementSibling).toHaveTextContent('$150.00');
    expect(screen.getByRole('button', { name: 'Abonar $50.00' })).toBeInTheDocument();
  });

  it('abonoExigeConfirmacion', async () => {
    const bff = simularBff({ [RUTA]: () => exito(movimiento(), 201) });
    const usuario = pintar();
    await llenar(usuario, '50');

    await usuario.click(screen.getByRole('button', { name: 'Abonar $50.00' }));

    const dialogo = screen.getByRole('dialog', { name: '¿Abonar $50.00 a la cuenta •••• 4821 de Juan Perez Lopez?' });
    expect(dialogo).toHaveTextContent('El saldo pasará de $100.00 a $150.00.');
    expect(bff.llamadasA(RUTA)).toHaveLength(0);

    await usuario.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bff.llamadasA(RUTA)).toHaveLength(0);
  });

  it('reintentoTrasErrorUsaLaMismaClave', async () => {
    let intentos = 0;
    const bff = simularBff({
      [RUTA]: () => {
        intentos += 1;
        return intentos === 1 ? Promise.reject(new TypeError('Failed to fetch')) : exito(movimiento({ saldoResultante: 150 }), 201);
      },
    });
    const usuario = pintar();
    await llenar(usuario, '50');
    await usuario.click(screen.getByRole('button', { name: 'Abonar $50.00' }));
    const dialogo = screen.getByRole('dialog');
    await usuario.click(within(dialogo).getByRole('button', { name: 'Abonar $50.00' }));

    expect(await within(dialogo).findByText(/No supimos si el abono se aplicó/)).toBeInTheDocument();
    await usuario.click(within(dialogo).getByRole('button', { name: 'Intentar de nuevo' }));

    expect(await screen.findByText('Abonamos $50.00. Saldo nuevo: $150.00.')).toBeInTheDocument();
    const [primera, segunda] = bff.llamadasA(RUTA);
    expect(segunda?.cuerpo?.claveIdempotencia).toBe(primera?.cuerpo?.claveIdempotencia);
  });

  it('unRechazoDelServidorNoReutilizaLaClave', async () => {
    const bff = simularBff({
      [RUTA]: () => fallo(422, 'CUENTA_NO_OPERABLE', 'La cuenta no está activa.'),
    });
    const usuario = pintar();
    await llenar(usuario, '50');
    await usuario.click(screen.getByRole('button', { name: 'Abonar $50.00' }));
    await usuario.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Abonar $50.00' }));

    expect(await screen.findByText('La cuenta no está activa.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bff.llamadasA(RUTA)).toHaveLength(1);
    expect(sessionStorage.getItem('ventanilla:idempotencia:abono:1234564821')).toBeNull();
  });

  it('montoMayorAlMaximoSeRechaza', async () => {
    const bff = simularBff({});
    const usuario = pintar();
    await llenar(usuario, '50000.01');

    await usuario.click(screen.getByRole('button', { name: /^Abonar/ }));

    expect(await screen.findByText('El monto máximo por abono es $50,000.00.')).toBeInTheDocument();
    expect(screen.getByLabelText('Monto')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bff.llamadas).toHaveLength(0);
  });

  it('montoConMasDeDosDecimalesSeRechaza', async () => {
    simularBff({});
    const usuario = pintar();
    await llenar(usuario, '10.555');

    await usuario.click(screen.getByRole('button', { name: /^Abonar/ }));

    expect(await screen.findByText('Escribe un monto válido, con hasta 2 decimales.')).toBeInTheDocument();
  });

  it('conceptoDeMenosDeTresCaracteresSeRechaza', async () => {
    const bff = simularBff({});
    const usuario = pintar();
    await llenar(usuario, '50', 'ab');

    await usuario.click(screen.getByRole('button', { name: 'Abonar $50.00' }));

    expect(await screen.findByText('El concepto debe tener de 3 a 120 caracteres.')).toBeInTheDocument();
    expect(screen.getByLabelText('Concepto')).toHaveAttribute('aria-invalid', 'true');
    expect(bff.llamadas).toHaveLength(0);
  });
});
