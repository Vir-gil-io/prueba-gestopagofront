import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { MarcoCliente } from './MarcoCliente';

const navegacion = vi.hoisted(() => ({
  ruta: '/catalogo',
  enrutador: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() },
}));
vi.mock('next/navigation', () => ({
  usePathname: () => navegacion.ruta,
  useRouter: () => navegacion.enrutador,
}));
const salida = vi.hoisted(() => ({ navegarFuera: vi.fn() }));
vi.mock('@/compartido/navegacion', () => salida);

const SESION = {
  plataforma: 'WEB',
  dispositivo: 'Chrome en Windows',
  inicio: new Date().toISOString(),
  ultimoUso: new Date().toISOString(),
  expiraMaximo: new Date(Date.now() + 8 * 3_600_000).toISOString(),
  totpActivo: false,
};

function pintar(ruta: string) {
  navegacion.ruta = ruta;
  const envoltorio = crearEnvoltorio();
  render(
    <MarcoCliente nombre="Juan Pérez">
      <p>Contenido</p>
    </MarcoCliente>,
    { wrapper: envoltorio.Envoltorio },
  );
  return { usuario: userEvent.setup() };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('MarcoCliente', () => {
  it('marcaLaSeccionActual', () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(SESION) });
    pintar('/historial');

    expect(screen.getByRole('link', { name: 'Historial' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Catálogo' })).not.toHaveAttribute('aria-current');
  });

  it('elDetalleDeUnServicioCuentaComoCatalogo', () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(SESION) });
    pintar('/catalogo/133');

    expect(screen.getByRole('link', { name: 'Catálogo' })).toHaveAttribute('aria-current', 'page');
  });

  it('muestraElNombreYElContenido', () => {
    simularBff({ '/api/auth/sesion/consulta': () => exito(SESION) });
    pintar('/catalogo');

    expect(screen.getByText('Juan Pérez')).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Contenido');
  });

  it('cerrarSesionLlevaAlIngresoConNavegacionCompleta', async () => {
    const bff = simularBff({
      '/api/auth/sesion/consulta': () => exito(SESION),
      '/api/auth/sesion/cierre': () => exito({}),
    });
    const { usuario } = pintar('/catalogo');

    await usuario.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    // Una navegación completa descarta el saldo y el historial que quedaron en memoria.
    await waitFor(() => expect(salida.navegarFuera).toHaveBeenCalledWith('/ingresar?motivo=CIERRE'));
    expect(bff.llamadasA('/api/auth/sesion/cierre')).toHaveLength(1);
    expect(navegacion.enrutador.replace).not.toHaveBeenCalled();
  });

  it('siNoSePuedeCerrarLaSesionLoDice', async () => {
    simularBff({
      '/api/auth/sesion/consulta': () => exito(SESION),
      '/api/auth/sesion/cierre': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    const { usuario } = pintar('/catalogo');

    await usuario.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    expect(await screen.findByText('No pudimos cerrar tu sesión. Revisa tu conexión e inténtalo de nuevo.')).toBeInTheDocument();
    expect(salida.navegarFuera).not.toHaveBeenCalled();
  });
});
