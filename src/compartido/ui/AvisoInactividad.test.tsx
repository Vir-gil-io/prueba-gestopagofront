import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearEnvoltorio, respuestaJson } from '../../../pruebas/consultas';
import { AvisoInactividad } from './AvisoInactividad';

const AHORA = new Date('2026-12-05T12:00:00Z').getTime();
const fetchFalso = vi.fn();

function sesionConUltimoUso(hace: number) {
  return {
    plataforma: 'WEB',
    dispositivo: 'Chrome en Windows',
    inicio: new Date(AHORA - 3_600_000).toISOString(),
    ultimoUso: new Date(AHORA - hace).toISOString(),
    expiraMaximo: new Date(AHORA + 3_600_000).toISOString(),
    totpActivo: false,
  };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(AHORA);
  fetchFalso.mockReset();
  vi.stubGlobal('fetch', fetchFalso);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function avanzar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

/** Avanza de segundo en segundo para que React pinte entre tics, como en el navegador. */
async function avanzarSegundos(segundos: number) {
  for (let i = 0; i < segundos; i++) {
    await avanzar(1_000);
  }
}

function barra() {
  return screen.queryByRole('region', { name: 'Aviso de inactividad' });
}

describe('AvisoInactividad', () => {
  it('apareceConDosMinutosOMenos', async () => {
    fetchFalso.mockImplementation(async () => respuestaJson(sesionConUltimoUso(12 * 60_000)));
    const { Envoltorio } = crearEnvoltorio();
    render(<AvisoInactividad />, { wrapper: Envoltorio });
    await avanzar(10);
    expect(barra()).not.toBeInTheDocument();

    await avanzarSegundos(65);

    expect(barra()).toHaveTextContent(/Tu sesión se cerrará en 1:5\d por inactividad\./);
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión se cerrará en menos de 2 minutos por inactividad.');
    expect(screen.getByRole('button', { name: 'Seguir aquí' })).toBeInTheDocument();
  });

  it('seguirAquiRegistraActividad', async () => {
    let ultimoUso = 14 * 60_000;
    fetchFalso.mockImplementation(async (url: string) => {
      if (url === '/api/auth/sesion/actividad') {
        ultimoUso = 0;
        return respuestaJson({});
      }
      return respuestaJson(sesionConUltimoUso(ultimoUso));
    });
    const { Envoltorio } = crearEnvoltorio();
    render(<AvisoInactividad />, { wrapper: Envoltorio });
    await avanzar(10);
    expect(barra()).toHaveTextContent(/Tu sesión se cerrará en 1:00 por inactividad\./);
    expect(screen.getByRole('status')).toHaveTextContent('menos de 1 minuto');

    await act(async () => {
      screen.getByRole('button', { name: 'Seguir aquí' }).click();
      await vi.advanceTimersByTimeAsync(10);
    });

    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/auth/sesion/actividad')).toBe(true);
    expect(barra()).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('cercaDelLimiteDeOchoHorasAvisaSinOfrecerSeguirAqui', async () => {
    // En uso, pero a 90 s de la duración máxima: "Seguir aquí" no alargaría nada.
    fetchFalso.mockImplementation(async () =>
      respuestaJson({ ...sesionConUltimoUso(0), expiraMaximo: new Date(AHORA + 90_000).toISOString() }),
    );
    const { Envoltorio } = crearEnvoltorio();
    render(<AvisoInactividad />, { wrapper: Envoltorio });
    await avanzar(10);

    const aviso = screen.getByRole('region', { name: 'Aviso de fin de sesión' });
    expect(aviso).toHaveTextContent(/Tu sesión llega a su límite de 8 horas en 1:[23]\d\./);
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión llega a su límite de 8 horas en menos de 2 minutos.');
    expect(screen.queryByRole('button', { name: 'Seguir aquí' })).not.toBeInTheDocument();
    expect(barra()).not.toBeInTheDocument();
  });
});
