import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { movimiento, pagina } from '../../../../pruebas/ejecutivo';
import { ListaAbonos } from './ListaAbonos';

const RUTA = '/api/cuentas/movimientos/consulta';

describe('ListaAbonos', () => {
  it('listaDeAbonosPideSoloAbonos', async () => {
    const bff = simularBff({
      [RUTA]: () => exito(pagina([movimiento({ monto: 500, saldoResultante: 650, concepto: 'Depósito inicial' })])),
    });
    const { Envoltorio } = crearEnvoltorio();
    render(<ListaAbonos />, { wrapper: Envoltorio });

    const tabla = await screen.findByRole('table', { name: 'Abonos realizados' });
    expect(within(tabla).getByText('Depósito inicial')).toBeInTheDocument();
    expect(within(tabla).getByText('$500.00')).toBeInTheDocument();
    expect(within(tabla).getByText('1234564821')).toBeInTheDocument();
    expect(bff.llamadasA(RUTA)[0]?.cuerpo).toEqual({ tipo: 'ABONO', pagina: 0, tamanio: 20 });
  });

  it('sinAbonosLoDice', async () => {
    simularBff({ [RUTA]: () => exito(pagina([])) });
    const { Envoltorio } = crearEnvoltorio();
    render(<ListaAbonos />, { wrapper: Envoltorio });

    expect(await screen.findByText('Aún no hay abonos.')).toBeInTheDocument();
  });
});
