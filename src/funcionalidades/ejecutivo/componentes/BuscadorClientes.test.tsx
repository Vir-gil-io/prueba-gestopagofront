import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { cliente, pagina } from '../../../../pruebas/ejecutivo';
import { ProveedorBusquedaClientes } from '../busquedaClientes';
import { BuscadorClientes } from './BuscadorClientes';

const RUTA = '/api/clientes/consulta';

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(
    <Envoltorio>
      <ProveedorBusquedaClientes>
        <BuscadorClientes />
      </ProveedorBusquedaClientes>
    </Envoltorio>,
  );
  return userEvent.setup();
}

describe('BuscadorClientes', () => {
  it('buscarPorCurpEnviaElCriterio', async () => {
    const bff = simularBff({ [RUTA]: () => exito(pagina([cliente()])) });
    const usuario = pintar();
    await screen.findByRole('table', { name: 'Clientes' });
    expect(bff.llamadasA(RUTA)[0]?.cuerpo).toEqual({ pagina: 0, tamanio: 20 });

    await usuario.selectOptions(screen.getByLabelText('Buscar por'), 'CURP');
    await usuario.type(screen.getByLabelText('CURP'), 'pelj900515hdfrpn07');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));

    await screen.findByRole('table', { name: 'Clientes' });
    expect(bff.llamadasA(RUTA).at(-1)?.cuerpo).toEqual({ curp: 'PELJ900515HDFRPN07', pagina: 0, tamanio: 20 });
  });

  it('buscarPorNombreYApellidosLosSepara', async () => {
    const bff = simularBff({ [RUTA]: () => exito(pagina([cliente()])) });
    const usuario = pintar();
    await screen.findByRole('table', { name: 'Clientes' });

    await usuario.type(screen.getByLabelText('Nombre y apellidos'), '  Juan  Pérez López ');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));

    await screen.findByRole('table', { name: 'Clientes' });
    expect(bff.llamadasA(RUTA).at(-1)?.cuerpo).toEqual({
      nombre: 'Juan',
      apellidoPaterno: 'Pérez',
      apellidoMaterno: 'López',
      pagina: 0,
      tamanio: 20,
    });
  });

  it('unCriterioMalEscritoNoBusca', async () => {
    const bff = simularBff({ [RUTA]: () => exito(pagina([cliente()])) });
    const usuario = pintar();
    await screen.findByRole('table', { name: 'Clientes' });

    await usuario.selectOptions(screen.getByLabelText('Buscar por'), 'Número de cuenta');
    await usuario.type(screen.getByLabelText('Número de cuenta'), '12345');
    await usuario.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByText('El número de cuenta tiene 10 dígitos.')).toBeInTheDocument();
    expect(screen.getByLabelText('Número de cuenta')).toHaveAttribute('aria-invalid', 'true');
    expect(bff.llamadasA(RUTA)).toHaveLength(1);
  });

  it('tablaPaginadaMuestraElEstatus', async () => {
    const bff = simularBff({
      [RUTA]: (cuerpo) =>
        exito(
          pagina(
            [
              cliente(),
              cliente({ id: 8, activo: false, contacto: { correo: 'ana@example.com', telefonoMovil: '5511111111' } }),
            ],
            { pagina: Number(cuerpo?.pagina ?? 0), totalElementos: 45, totalPaginas: 3 },
          ),
        ),
    });
    const usuario = pintar();

    const tabla = await screen.findByRole('table', { name: 'Clientes' });
    const filas = within(tabla).getAllByRole('row').slice(1);
    expect(within(filas[0]!).getByText('Juan Perez Lopez')).toBeInTheDocument();
    expect(within(filas[0]!).getByText('Activo')).toBeInTheDocument();
    expect(within(filas[1]!).getByText('Dado de baja')).toBeInTheDocument();
    expect(within(filas[0]!).getByRole('link', { name: 'Ver a Juan Perez Lopez' })).toHaveAttribute(
      'href',
      '/ejecutivo/clientes/7',
    );
    expect(screen.getByText('Página 1 de 3')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument();
    expect(bff.llamadasA(RUTA).at(-1)?.cuerpo).toEqual({ pagina: 1, tamanio: 20 });
  });

  it('sinResultadosLoDice', async () => {
    simularBff({ [RUTA]: () => exito(pagina([])) });
    pintar();

    expect(await screen.findByText('No encontramos clientes.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
