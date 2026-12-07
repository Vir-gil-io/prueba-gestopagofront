import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { sesion } from '../../../../pruebas/sesion';
import { SesionActual } from './SesionActual';

const salida = vi.hoisted(() => ({ navegarFuera: vi.fn() }));
vi.mock('@/compartido/navegacion', () => salida);

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<SesionActual />, { wrapper: Envoltorio });
  return { usuario: userEvent.setup() };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('SesionActual', () => {
  it('muestraElDispositivoYElInicioDeLaSesion', async () => {
    const actual = sesion();
    simularBff({ '/api/auth/sesion/consulta': () => exito(actual) });
    pintar();

    expect(await screen.findByText('Chrome en Windows')).toBeInTheDocument();
    expect(screen.getByText('Navegador web')).toBeInTheDocument();
    expect(screen.getByText(formatearFechaHora(actual.inicio))).toBeInTheDocument();
    expect(screen.getByText(formatearFechaHora(actual.expiraMaximo))).toBeInTheDocument();
  });

  it('sesionSinNombreDeDispositivoLoDice', async () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(sesion({ dispositivo: null })) });
    pintar();

    expect(await screen.findByText('Sin nombre')).toBeInTheDocument();
  });

  it('cerrarSesionLlevaAIngresar', async () => {
    const bff = simularBff({
      '/api/auth/sesion/consulta': () => exito(sesion()),
      '/api/auth/sesion/cierre': () => exito({}),
    });
    const { usuario } = pintar();
    await screen.findByText('Chrome en Windows');

    await usuario.click(screen.getByRole('button', { name: 'Cerrar esta sesión' }));

    await vi.waitFor(() => expect(salida.navegarFuera).toHaveBeenCalledWith('/ingresar?motivo=CIERRE'));
    expect(bff.llamadasA('/api/auth/sesion/cierre')).toHaveLength(1);
  });
});
