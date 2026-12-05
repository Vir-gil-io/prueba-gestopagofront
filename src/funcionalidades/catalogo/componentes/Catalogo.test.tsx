import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { CFE, CONSULTA, cuenta, pagina, REGALO, servicio, TELCEL, TESORERIA } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { ProveedorCriterioCatalogo } from '../criterio';
import { Catalogo } from './Catalogo';

const SAT = servicio({ idServicio: 500, servicio: 'SAT', grupo: 'GOBIERNO', grupoNombre: 'Gobierno', tipoFront: 2 });
const PRIMERA_PAGINA = pagina([TELCEL, CFE, REGALO, CONSULTA], { totalElementos: 50, totalPaginas: 3 });

type Rutas = Parameters<typeof simularBff>[0];

function simular(rutas: Rutas = {}) {
  return simularBff({
    '/api/cuentas/consulta': () =>
      exito(pagina([cuenta({ id: 9, numeroCuenta: '0000001111', estatus: 'INACTIVA', saldo: 0 }), cuenta()])),
    '/api/productos/consulta': (cuerpo) => {
      if (cuerpo?.grupo === 'GOBIERNO') {
        return exito(pagina([SAT, TESORERIA]));
      }
      if (cuerpo?.pagina === 1) {
        return exito(pagina([SAT], { pagina: 1, totalElementos: 50, totalPaginas: 3 }));
      }
      return exito(PRIMERA_PAGINA);
    },
    ...rutas,
  });
}

function pintar({ sinReintentos = false } = {}) {
  const envoltorio = crearEnvoltorio();
  if (sinReintentos) {
    // La app reintenta dos veces los errores de red; aquí se ve el error al primer intento.
    envoltorio.cliente.setQueryDefaults(['catalogo'], { retry: false });
  }
  render(
    <ProveedorCriterioCatalogo>
      <Catalogo />
    </ProveedorCriterioCatalogo>,
    { wrapper: envoltorio.Envoltorio },
  );
  return { usuario: userEvent.setup() };
}

function consultas(bff: ReturnType<typeof simular>) {
  return bff.llamadasA('/api/productos/consulta').map((llamada) => llamada.cuerpo);
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

describe('Catalogo', () => {
  it('escribirRapidoHaceUnaSolaConsulta', async () => {
    const bff = simular();
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar servicio' }), 'telcel');
    await waitFor(() => expect(consultas(bff)).toHaveLength(2));
    await esperar(400);

    expect(consultas(bff)).toEqual([
      { pagina: 0, tamanio: 20 },
      { texto: 'telcel', pagina: 0, tamanio: 20 },
    ]);
  });

  it('elegirCategoriaFiltraPorGrupo', async () => {
    const bff = simular();
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    await usuario.click(screen.getByRole('button', { name: 'Gobierno' }));

    expect(screen.getByRole('button', { name: 'Gobierno' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('link', { name: /SAT/ })).toBeInTheDocument();
    expect(consultas(bff).at(-1)).toEqual({ grupo: 'GOBIERNO', pagina: 0, tamanio: 20 });

    await usuario.click(screen.getByRole('button', { name: 'Gobierno' }));

    expect(screen.getByRole('button', { name: 'Gobierno' })).toHaveAttribute('aria-pressed', 'false');
    expect(await screen.findByRole('link', { name: /Telcel/ })).toBeInTheDocument();
    expect(consultas(bff).filter((cuerpo) => cuerpo?.grupo === undefined)).toHaveLength(1);
  });

  it('escribirOElegirCategoriaRegresaALaPrimeraPagina', async () => {
    const bff = simular();
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });
    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByRole('link', { name: /SAT/ });

    await usuario.click(screen.getByRole('button', { name: 'Gobierno' }));

    await waitFor(() => expect(consultas(bff).at(-1)).toEqual({ grupo: 'GOBIERNO', pagina: 0, tamanio: 20 }));
  });

  it('cambiarDePaginaConservaLaListaMientrasCarga', async () => {
    let liberar: () => void = () => undefined;
    const pendiente = new Promise<void>((resolver) => {
      liberar = resolver;
    });
    simular({
      '/api/productos/consulta': async (cuerpo) => {
        if (cuerpo?.pagina === 1) {
          await pendiente;
          return exito(pagina([SAT], { pagina: 1, totalElementos: 50, totalPaginas: 3 }));
        }
        return exito(PRIMERA_PAGINA);
      },
    });
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(screen.getByRole('link', { name: /Telcel/ })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Servicios' })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('Página 2 de 3')).toBeInTheDocument();

    liberar();

    expect(await screen.findByRole('link', { name: /SAT/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Telcel/ })).not.toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Servicios' })).toHaveAttribute('aria-busy', 'false');
  });

  it('volverAUnaPaginaVistaNoRepiteLaConsulta', async () => {
    const bff = simular();
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });
    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
    await screen.findByRole('link', { name: /SAT/ });

    await usuario.click(screen.getByRole('button', { name: 'Anterior' }));

    expect(await screen.findByRole('link', { name: /Telcel/ })).toBeInTheDocument();
    expect(consultas(bff).filter((cuerpo) => cuerpo?.pagina === 0)).toHaveLength(1);
  });

  it('servicioNoDisponibleSeMuestraAtenuadoYSinEnlace', async () => {
    simular();
    pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    const fila = screen.getByText('Consulta de saldo').closest('li');

    expect(fila).not.toBeNull();
    expect(fila).toHaveClass('noDisponible');
    expect(within(fila as HTMLElement).getByText('No disponible')).toBeInTheDocument();
    expect(within(fila as HTMLElement).queryByRole('link')).not.toBeInTheDocument();
  });

  it('cadaFilaDiceCuantoCuesta', async () => {
    simular();
    pintar();

    const telcel = await screen.findByRole('link', { name: /Telcel/ });

    expect(telcel).toHaveAttribute('href', '/catalogo/133');
    expect(telcel).toHaveTextContent('3 montos desde $20.00');
    expect(screen.getByRole('link', { name: /CFE/ })).toHaveTextContent('Pago de servicio');
    expect(screen.getByRole('link', { name: /CFE/ })).toHaveTextContent('Comisión $12.00');
    expect(screen.getByRole('link', { name: /Tarjeta de regalo/ })).toHaveTextContent('Monto $200.00');
  });

  it('listaVaciaInvitaACambiarLaBusqueda', async () => {
    simular({
      '/api/productos/consulta': (cuerpo) => exito(cuerpo?.texto === 'xyz' ? pagina([]) : PRIMERA_PAGINA),
    });
    const { usuario } = pintar();
    await screen.findByRole('link', { name: /Telcel/ });

    await usuario.type(screen.getByRole('searchbox', { name: 'Buscar servicio' }), 'xyz');

    expect(await screen.findByText('No encontramos servicios con «xyz».')).toBeInTheDocument();
    expect(screen.getByText('Prueba con otra palabra o elige una categoría.')).toBeInTheDocument();
  });

  it('errorDeComunicacionPermiteReintentar', async () => {
    let intentos = 0;
    simular({
      '/api/productos/consulta': () => {
        intentos += 1;
        if (intentos === 1) {
          throw new TypeError('Failed to fetch');
        }
        return exito(PRIMERA_PAGINA);
      },
    });
    const { usuario } = pintar({ sinReintentos: true });

    const alerta = await screen.findByRole('alert');
    expect(alerta).toHaveTextContent('No hay conexión. Revisa tu red e inténtalo de nuevo.');

    await usuario.click(within(alerta).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /Telcel/ })).toBeInTheDocument();
  });

  it('anunciaCuantosServiciosEncontro', async () => {
    simular();
    pintar();

    expect(await screen.findByText('50 servicios')).toBeInTheDocument();
  });

  it('muestraSaldoYCuentaEnmascarada', async () => {
    simular();
    pintar();

    expect(await screen.findByText('Cuenta •••• 4821')).toBeInTheDocument();
    expect(screen.getByText('$1,250.00')).toBeInTheDocument();
  });

  it('sinCuentaActivaLoDiceEnElEncabezado', async () => {
    simular({
      '/api/cuentas/consulta': () => exito(pagina([cuenta({ estatus: 'BLOQUEADA' })])),
    });
    pintar();

    expect(
      await screen.findByText('Tu cuenta no está activa. Comunícate con tu ejecutivo.'),
    ).toBeInTheDocument();
  });
});
