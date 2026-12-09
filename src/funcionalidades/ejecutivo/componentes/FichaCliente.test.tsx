import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { cliente, cuenta, movimiento, pagina } from '../../../../pruebas/ejecutivo';
import { FichaCliente } from './FichaCliente';

const RUTAS = {
  cliente: '/api/clientes/consulta',
  cuentas: '/api/cuentas/consulta',
  movimientos: '/api/cuentas/movimientos/consulta',
  abonos: '/api/cuentas/abonos',
  reinicio: '/api/usuarios/segundo-factor/reinicio',
  baja: '/api/clientes/baja',
  reactivacion: '/api/clientes/reactivacion',
  reactivacionCuenta: '/api/cuentas/reactivacion',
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

  it('darDeBajaPideConfirmacionYConservaAlCliente', async () => {
    const estado = { cliente: cliente() };
    const bff = simularBff({
      [RUTAS.cliente]: () => exito(pagina([estado.cliente])),
      [RUTAS.cuentas]: () => exito(pagina([cuenta({ estatus: estado.cliente.activo ? 'ACTIVA' : 'INACTIVA' })])),
      [RUTAS.movimientos]: () => exito(pagina([])),
      [RUTAS.baja]: () => {
        estado.cliente = cliente({ activo: false, fechaBaja: '2026-12-05T18:30:00Z' });
        return exito(estado.cliente);
      },
    });
    const usuario = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Dar de baja' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Dar de baja a Juan Perez Lopez?' });
    expect(dialogo).toHaveTextContent(
      'Se cerrará su sesión, ya no podrá entrar y sus cuentas activas quedarán inactivas. Sus datos, cuentas y movimientos se conservan.',
    );
    expect(bff.llamadasA(RUTAS.baja)).toHaveLength(0);

    await usuario.click(within(dialogo).getByRole('button', { name: 'Dar de baja' }));

    const confirmacion = await screen.findByText('Dimos de baja a Juan Perez Lopez. Su información y su historial se conservan.');
    expect(confirmacion.closest('[role="status"]')).toHaveFocus();
    expect(bff.llamadasA(RUTAS.baja)[0]?.cuerpo).toEqual({ id: 7 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Juan Perez Lopez' })).toBeInTheDocument();
    expect(screen.getAllByText('Dado de baja').length).toBeGreaterThan(0);
    expect(screen.getByText('Fecha de baja')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument();
    expect(await screen.findByText('Esta cuenta está inactiva; no se le puede abonar.')).toBeInTheDocument();
  });

  it('bajaFallidaMuestraElMotivoYNoCierraElDialogo', async () => {
    simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente()])),
      [RUTAS.cuentas]: () => exito(pagina([])),
      [RUTAS.baja]: () => fallo(404, 'CLIENTE_NO_ENCONTRADO', 'No existe el cliente con id 7.'),
    });
    const usuario = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Dar de baja' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Dar de baja a Juan Perez Lopez?' });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Dar de baja' }));

    expect(await within(dialogo).findByText('No existe el cliente con id 7.')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '¿Dar de baja a Juan Perez Lopez?' })).toBeInTheDocument();
  });

  it('clienteDadoDeBajaNoOfreceLaBaja', async () => {
    simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente({ activo: false, fechaBaja: '2026-12-01T16:00:00Z' })])),
      [RUTAS.cuentas]: () => exito(pagina([])),
    });
    pintar();

    expect(await screen.findByText('Este cliente está dado de baja: sus cuentas están inactivas y no se les puede abonar.')).toBeInTheDocument();
    expect(screen.getByText('Fecha de baja')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dar de baja' })).not.toBeInTheDocument();
  });

  it('reactivarDevuelveAlClienteYSusCuentasInactivas', async () => {
    const estado = {
      cliente: cliente({ activo: false, fechaBaja: '2026-12-01T16:00:00Z' }),
      cuentas: [cuenta({ estatus: 'INACTIVA' }), cuenta({ id: 4, numeroCuenta: '1234567777', estatus: 'BLOQUEADA' })],
    };
    const bff = simularBff({
      [RUTAS.cliente]: () => exito(pagina([estado.cliente])),
      [RUTAS.cuentas]: () => exito(pagina(estado.cuentas)),
      [RUTAS.movimientos]: () => exito(pagina([])),
      [RUTAS.reactivacion]: () => {
        estado.cliente = cliente();
        return exito(estado.cliente);
      },
      [RUTAS.reactivacionCuenta]: (cuerpo) => {
        estado.cuentas = estado.cuentas.map((c) => (c.numeroCuenta === cuerpo?.numeroCuenta ? { ...c, estatus: 'ACTIVA' } : c));
        return exito(estado.cuentas.find((c) => c.numeroCuenta === cuerpo?.numeroCuenta));
      },
    });
    const usuario = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Reactivar' }));
    const dialogo = screen.getByRole('dialog', { name: '¿Reactivar a Juan Perez Lopez?' });
    expect(dialogo).toHaveTextContent(
      'Podrá volver a entrar con su misma contraseña y sus cuentas inactivas volverán a estar activas. Las cuentas bloqueadas o canceladas no cambian.',
    );
    expect(bff.llamadasA(RUTAS.reactivacion)).toHaveLength(0);

    await usuario.click(within(dialogo).getByRole('button', { name: 'Reactivar' }));

    const confirmacion = await screen.findByText('Reactivamos a Juan Perez Lopez y su cuenta.');
    expect(confirmacion.closest('[role="status"]')).toHaveFocus();
    expect(bff.llamadasA(RUTAS.reactivacion)[0]?.cuerpo).toEqual({ id: 7 });
    expect(bff.llamadasA(RUTAS.reactivacionCuenta).map((llamada) => llamada.cuerpo)).toEqual([{ numeroCuenta: '1234564821' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Dar de baja' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reactivar' })).not.toBeInTheDocument();
    expect(screen.queryByText('Fecha de baja')).not.toBeInTheDocument();
    expect(await screen.findByText('Esta cuenta está bloqueada; no se le puede abonar.')).toBeInTheDocument();
  });

  it('cuentaQueNoSeReactivaLoDice', async () => {
    simularBff({
      [RUTAS.cliente]: () => exito(pagina([cliente({ activo: false, fechaBaja: '2026-12-01T16:00:00Z' })])),
      [RUTAS.cuentas]: () => exito(pagina([cuenta({ estatus: 'INACTIVA' })])),
      [RUTAS.movimientos]: () => exito(pagina([])),
      [RUTAS.reactivacion]: () => exito(cliente()),
      [RUTAS.reactivacionCuenta]: () => fallo(409, 'CLIENTE_INACTIVO', 'Solo los clientes activos pueden tener cuentas activas'),
    });
    const usuario = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Reactivar' }));
    await usuario.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Reactivar' }));

    expect(
      await screen.findByText('Reactivamos a Juan Perez Lopez, pero la cuenta •••• 4821 sigue inactiva.'),
    ).toBeInTheDocument();
  });
});
