import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { sesion } from '../../../../pruebas/sesion';
import { MarcoEjecutivo } from './MarcoEjecutivo';

const navegacion = vi.hoisted(() => ({
  ruta: '/ejecutivo/clientes',
  enrutador: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() },
}));
vi.mock('next/navigation', () => ({
  usePathname: () => navegacion.ruta,
  useRouter: () => navegacion.enrutador,
}));
const salida = vi.hoisted(() => ({ navegarFuera: vi.fn() }));
vi.mock('@/compartido/navegacion', () => salida);

function pintar(ruta: string) {
  navegacion.ruta = ruta;
  const { Envoltorio } = crearEnvoltorio();
  render(
    <MarcoEjecutivo nombre="ana.ruiz">
      <p>Contenido</p>
    </MarcoEjecutivo>,
    { wrapper: Envoltorio },
  );
  return userEvent.setup();
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('MarcoEjecutivo', () => {
  it('marcaLaSeccionActualEnLaNavegacionLateral', () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(sesion()) });
    pintar('/ejecutivo/clientes/7');

    const navegacionLateral = screen.getByRole('navigation', { name: 'Panel del ejecutivo' });
    expect(navegacionLateral).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clientes' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Abonos realizados' })).not.toHaveAttribute('aria-current');
    expect(screen.getByRole('link', { name: 'Seguridad' })).toHaveAttribute('href', '/seguridad');
  });

  it('muestraElNombreYElContenido', () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(sesion()) });
    pintar('/ejecutivo/abonos');

    expect(screen.getByText('ana.ruiz')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Contenido');
  });

  it('cerrarSesionLlevaAlIngreso', async () => {
    const bff = simularBff({
      '/api/auth/sesion/consulta': () => exito(sesion()),
      '/api/auth/sesion/cierre': () => exito({}),
    });
    const usuario = pintar('/ejecutivo/clientes');

    await usuario.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await waitFor(() => expect(salida.navegarFuera).toHaveBeenCalledWith('/ingresar?motivo=CIERRE'));
    expect(bff.llamadasA('/api/auth/sesion/cierre')).toHaveLength(1);
  });
});
