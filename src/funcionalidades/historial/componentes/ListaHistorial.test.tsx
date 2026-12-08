import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { pagina } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago } from '../../../../pruebas/pagos';
import { ProveedorPaginaHistorial } from '../paginaHistorial';
import { ListaHistorial } from './ListaHistorial';

const TELCEL = pago();
const CFE = pago({
  id: 40,
  idServicio: 166,
  servicio: 'CFE',
  producto: 'Pago de luz',
  telefono: null,
  referencia: '012345678901234567890123ABCD',
  monto: 350.5,
  comision: 10,
  total: 360.5,
  numeroAutorizacion: 'AUT77120',
  fechaCreacion: '2026-12-03T18:05:00Z',
});

type Rutas = Parameters<typeof simularBff>[0];

function simular(rutas: Rutas = {}) {
  return simularBff({
    '/api/pagos/consulta': (cuerpo) =>
      cuerpo?.pagina === 1
        ? exito(pagina([CFE], { pagina: 1, tamanio: 10, totalElementos: 11, totalPaginas: 2 }))
        : exito(pagina([TELCEL, CFE], { tamanio: 10, totalElementos: 11, totalPaginas: 2 })),
    ...rutas,
  });
}

function pintar() {
  const envoltorio = crearEnvoltorio();
  // La app reintenta dos veces los errores del servidor; aquí se ve el error al primer intento.
  envoltorio.cliente.setQueryDefaults(['historial'], { retry: false });
  render(
    <ProveedorPaginaHistorial>
      <ListaHistorial />
    </ProveedorPaginaHistorial>,
    { wrapper: envoltorio.Envoltorio },
  );
  return { usuario: userEvent.setup() };
}

const consultas = (bff: ReturnType<typeof simular>) => bff.llamadasA('/api/pagos/consulta').map((llamada) => llamada.cuerpo);

describe('ListaHistorial', () => {
  it('muestraSoloComprasAplicadas', async () => {
    const bff = simular();
    pintar();

    await screen.findByRole('link', { name: /Telcel/ });

    expect(consultas(bff)).toEqual([{ estatus: 'APLICADO', pagina: 0, tamanio: 10 }]);
    expect(screen.getByRole('heading', { level: 1, name: 'Historial de compras' })).toBeInTheDocument();
  });

  it('cadaFilaMuestraFechaProductoImporteYAutorizacion', async () => {
    simular();
    pintar();

    const telcel = await screen.findByRole('link', { name: /Telcel/ });

    expect(telcel).toHaveAttribute('href', '/historial/41');
    expect(within(telcel).getByText(formatearFechaHora(TELCEL.fechaCreacion))).toBeInTheDocument();
    expect(within(telcel).getByText('Telcel $50')).toBeInTheDocument();
    expect(within(telcel).getByText('$50.00')).toBeInTheDocument();
    expect(within(telcel).getByText('AUT889120')).toBeInTheDocument();
    const cfe = screen.getByRole('link', { name: /CFE/ });
    expect(within(cfe).getByText('$360.50')).toBeInTheDocument();
    // Orden del servidor: la más reciente primero.
    const enlaces = within(screen.getByRole('list', { name: 'Compras' })).getAllByRole('link');
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual(['/historial/41', '/historial/40']);
  });

  it('laReferenciaEnLaListaSoloMuestraCuatro', async () => {
    simular();
    pintar();

    const cfe = await screen.findByRole('link', { name: /CFE/ });
    const telcel = screen.getByRole('link', { name: /Telcel/ });

    expect(within(cfe).getByText('•••• ABCD')).toBeInTheDocument();
    expect(within(telcel).getByText('•••• 5678')).toBeInTheDocument();
    expect(screen.queryByText(/012345678901234567890123ABCD/)).not.toBeInTheDocument();
    expect(screen.queryByText(/55 1234 5678|5512345678/)).not.toBeInTheDocument();
  });

  it('sinComprasInvitaAComprar', async () => {
    simular({ '/api/pagos/consulta': () => exito(pagina([], { tamanio: 10 })) });
    pintar();

    expect(await screen.findByRole('heading', { name: 'Aún no tienes compras.' })).toBeInTheDocument();
    expect(screen.getByText('Cuando pagues un servicio, aparecerá aquí.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ir al catálogo' })).toHaveAttribute('href', '/catalogo');
    expect(screen.queryByRole('navigation', { name: 'Paginación' })).not.toBeInTheDocument();
  });

  it('paginaSiguientePideLaPaginaUno', async () => {
    const bff = simular();
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Página 2 de 2')).toBeInTheDocument();
    await screen.findByRole('link', { name: /CFE/ });
    expect(screen.queryByRole('link', { name: /Telcel/ })).not.toBeInTheDocument();
    expect(consultas(bff).at(-1)).toEqual({ estatus: 'APLICADO', pagina: 1, tamanio: 10 });
    expect(screen.getByRole('list', { name: 'Compras' })).toHaveFocus();
  });

  it('errorPermiteReintentar', async () => {
    let intentos = 0;
    simular({
      '/api/pagos/consulta': () => {
        intentos += 1;
        return intentos === 1
          ? fallo(503, 'SERVICIO_NO_DISPONIBLE', 'El servicio no está disponible. Intenta más tarde.')
          : exito(pagina([TELCEL], { tamanio: 10 }));
      },
    });
    const { usuario } = pintar();

    expect(await screen.findByRole('alert')).toHaveTextContent('El servicio no está disponible. Intenta más tarde.');

    await usuario.click(screen.getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /Telcel/ })).toBeInTheDocument();
    expect(intentos).toBe(2);
  });
});
