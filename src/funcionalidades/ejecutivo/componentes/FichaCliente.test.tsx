import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { cliente, cuenta, movimiento, pagina } from '../../../../pruebas/ejecutivo';
import { FichaCliente } from './FichaCliente';

const RUTAS = {
  cliente: '/api/clientes/consulta',
  cuentas: '/api/cuentas/consulta',
  movimientos: '/api/cuentas/movimientos/consulta',
  abonos: '/api/cuentas/abonos',
  reinicio: '/api/usuarios/segundo-factor/reinicio',
} as const;

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<FichaCliente idCliente={7} />, { wrapper: Envoltorio });
  return userEvent.setup();
}

afterEach(() => {
  sessionStorage.clear();
});

describe('FichaCliente', () => {
  it('fichaMuestraCuentasYMovimientos', async () => {
    const bff = simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente()])),
      [RUTAS.cuentas]: () => exito(pagina([cuenta()])),
      [RUTAS.movimientos]: () =>
        exito(
          pagina([
            movimiento(),
            movimiento({ id: 91, tipo: 'CARGO', monto: 50, saldoResultante: 50, concepto: 'Telcel $50', pagoId: 41 }),
          ]),
        ),
    });
    pintar();

    expect(await screen.findByRole('heading', { level: 1, name: 'Juan Perez Lopez' })).toBeInTheDocument();
    expect(screen.getByText('PELJ900515HDFRPN07')).toBeInTheDocument();
    const laCuenta = await screen.findByRole('region', { name: 'Cuenta 1234564821' });
    expect(within(laCuenta).getByText('$100.00', { selector: '[data-saldo]' })).toBeInTheDocument();
    const tabla = await within(laCuenta).findByRole('table', { name: 'Últimos movimientos' });
    expect(within(tabla).getByText('Depósito en ventanilla')).toBeInTheDocument();
    expect(within(tabla).getByText('−$50.00')).toBeInTheDocument();
    expect(bff.llamadasA(RUTAS.cliente)[0]?.cuerpo).toEqual({ id: 7, pagina: 0, tamanio: 1 });
    expect(bff.llamadasA(RUTAS.cuentas)[0]?.cuerpo).toEqual({ clienteId: 7, pagina: 0, tamanio: 20 });
    expect(bff.llamadasA(RUTAS.movimientos)[0]?.cuerpo).toEqual({ numeroCuenta: '1234564821', pagina: 0, tamanio: 10 });
  });

  it('clienteInexistenteLoDice', async () => {
    simularBff({ [RUTAS.cliente]: () => exito(pagina([])) });
    pintar();

    expect(await screen.findByText('No encontramos este cliente.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a clientes' })).toHaveAttribute('href', '/ejecutivo/clientes');
  });

  it('cuentaInactivaNoPermiteAbonar', async () => {
    simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente()])),
      [RUTAS.cuentas]: () => exito(pagina([cuenta({ estatus: 'BLOQUEADA' })])),
      [RUTAS.movimientos]: () => exito(pagina([])),
    });
    pintar();

    expect(await screen.findByText('Esta cuenta está bloqueada; no se le puede abonar.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Monto')).not.toBeInTheDocument();
  });

  it('abonoConfirmadoUsaClaveDeIdempotenciaYActualizaElSaldo', async () => {
    const estado = { saldo: 100 };
    const bff = simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente()])),
      [RUTAS.cuentas]: () => exito(pagina([cuenta({ saldo: estado.saldo })])),
      [RUTAS.movimientos]: () => exito(pagina([])),
      [RUTAS.abonos]: (cuerpo) => {
        estado.saldo += Number(cuerpo?.monto);
        return exito(movimiento({ id: 95, monto: Number(cuerpo?.monto), saldoResultante: estado.saldo }), 201);
      },
    });
    const usuario = pintar();
    const laCuenta = await screen.findByRole('region', { name: 'Cuenta 1234564821' });

    await usuario.type(within(laCuenta).getByLabelText('Monto'), '50');
    await usuario.type(within(laCuenta).getByLabelText('Concepto'), 'Depósito en ventanilla');
    await usuario.click(within(laCuenta).getByRole('button', { name: 'Abonar $50.00' }));
    const dialogo = await screen.findByRole('dialog', { name: '¿Abonar $50.00 a la cuenta •••• 4821 de Juan Perez Lopez?' });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Abonar $50.00' }));

    expect(await screen.findByText('Abonamos $50.00. Saldo nuevo: $150.00.')).toBeInTheDocument();
    const [llamada] = bff.llamadasA(RUTAS.abonos);
    expect(llamada?.cuerpo).toEqual({
      claveIdempotencia: expect.stringMatching(/^[0-9a-f-]{36}$/),
      numeroCuenta: '1234564821',
      monto: 50,
      concepto: 'Depósito en ventanilla',
    });
    await waitFor(() => expect(within(laCuenta).getByText('$150.00', { selector: '[data-saldo]' })).toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(laCuenta).getByLabelText('Monto')).toHaveValue('');
    expect(sessionStorage.getItem('ventanilla:idempotencia:abono:1234564821')).toBeNull();
  });

  it('reiniciarSegundoFactorPideConfirmacion', async () => {
    const bff = simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente()])),
      [RUTAS.cuentas]: () => exito(pagina([])),
      [RUTAS.reinicio]: () => exito({}),
    });
    const usuario = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Reiniciar segundo factor' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Reiniciar el segundo factor de Juan Perez Lopez?' });
    expect(dialogo).toHaveTextContent(
      'Se quitará la app autenticadora y los códigos de recuperación de Juan Perez Lopez y se cerrará su sesión. Podrá entrar con el código por correo.',
    );
    expect(bff.llamadasA(RUTAS.reinicio)).toHaveLength(0);

    await usuario.click(within(dialogo).getByRole('button', { name: 'Reiniciar' }));

    expect(await screen.findByText('Reiniciamos el segundo factor de Juan Perez Lopez.')).toBeInTheDocument();
    expect(bff.llamadasA(RUTAS.reinicio)[0]?.cuerpo).toEqual({ clienteId: 7 });
  });
});
