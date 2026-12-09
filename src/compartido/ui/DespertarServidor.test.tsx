import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { exito, fallo, simularBff } from '../../../pruebas/bff';
import { crearEnvoltorio } from '../../../pruebas/consultas';
import { AvisoServidorLento } from './AvisoServidorLento';
import { DespertarServidor } from './DespertarServidor';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('DespertarServidor', () => {
  it('alAbrirseDespiertaAlServidorUnaSolaVez', async () => {
    const bff = simularBff({ '/api/despertar': () => exito({}) });
    const { Envoltorio } = crearEnvoltorio();

    render(
      <Envoltorio>
        <DespertarServidor />
        <DespertarServidor />
      </Envoltorio>,
    );

    await waitFor(() => expect(bff.llamadasA('/api/despertar')).toHaveLength(1));
  });

  it('mientrasDespiertaExplicaLaEspera', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
    simularBff({
      '/api/despertar': () => new Promise((resolver) => setTimeout(() => resolver(exito({})), 60_000)),
    });
    const { Envoltorio } = crearEnvoltorio();

    render(
      <Envoltorio>
        <DespertarServidor />
        <AvisoServidorLento />
      </Envoltorio>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_000);
    });

    expect(screen.getByRole('status')).toHaveTextContent('Despertando el servidor, puede tardar hasta 3 minutos.');

    await act(async () => {
      await vi.advanceTimersByTimeAsync(57_000);
    });

    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument();
  });

  it('siNoDespiertaNoMuestraNadaNiSacaDeLaPantalla', async () => {
    const bff = simularBff({
      '/api/despertar': () => fallo(502, 'BFF_SIN_CONEXION', 'No pudimos comunicarnos con el servidor.'),
    });
    const { Envoltorio, redirigir } = crearEnvoltorio();

    const { container } = render(
      <Envoltorio>
        <DespertarServidor />
      </Envoltorio>,
    );

    await waitFor(() => expect(bff.llamadasA('/api/despertar')).toHaveLength(1));
    expect(container).toBeEmptyDOMElement();
    expect(redirigir).not.toHaveBeenCalled();
  });
});
