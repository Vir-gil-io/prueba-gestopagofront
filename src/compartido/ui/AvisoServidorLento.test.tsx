import { useQuery } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearEnvoltorio } from '../../../pruebas/consultas';
import { AvisoServidorLento } from './AvisoServidorLento';

function Consulta({ demora, silenciar = false }: { demora: number; silenciar?: boolean }) {
  useQuery({
    queryKey: ['lenta', demora, silenciar],
    queryFn: () => new Promise((resolver) => setTimeout(() => resolver('ok'), demora)),
    meta: { silenciarAvisoLento: silenciar },
  });
  return null;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
});

async function avanzar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('AvisoServidorLento', () => {
  it('avisaQueElServidorDespiertaTrasCuatroSegundos', async () => {
    const { Envoltorio } = crearEnvoltorio();
    render(
      <Envoltorio>
        <Consulta demora={30_000} />
        <AvisoServidorLento />
      </Envoltorio>,
    );

    await avanzar(3_900);
    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument();
    await avanzar(200);

    expect(screen.getByRole('status')).toHaveTextContent('Despertando el servidor, puede tardar hasta 3 minutos.');
    await avanzar(30_000);
    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument();
  });

  it('noApareceSiLaRespuestaLlegaAntes', async () => {
    const { Envoltorio } = crearEnvoltorio();
    render(
      <Envoltorio>
        <Consulta demora={3_000} />
        <Consulta demora={30_000} silenciar />
        <AvisoServidorLento />
      </Envoltorio>,
    );

    await avanzar(10_000);

    expect(screen.queryByText(/Despertando el servidor/)).not.toBeInTheDocument();
  });
});
