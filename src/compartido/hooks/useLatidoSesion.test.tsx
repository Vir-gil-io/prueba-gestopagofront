import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { crearEnvoltorio, respuestaJson } from '../../../pruebas/consultas';
import { useLatidoSesion } from './useLatidoSesion';

const AHORA = new Date('2026-12-05T12:00:00Z').getTime();
let visibilidad: DocumentVisibilityState = 'visible';
const fetchFalso = vi.fn();

function sesion(ultimoUso: number) {
  return {
    plataforma: 'WEB',
    dispositivo: 'Chrome en Windows',
    inicio: new Date(AHORA - 3_600_000).toISOString(),
    ultimoUso: new Date(ultimoUso).toISOString(),
    expiraMaximo: new Date(AHORA + 7 * 3_600_000).toISOString(),
    totpActivo: false,
  };
}

function consultasDelLatido() {
  return fetchFalso.mock.calls.filter(([url]) => url === '/api/auth/sesion/consulta').length;
}

function cambiarVisibilidad(estado: DocumentVisibilityState) {
  visibilidad = estado;
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  vi.setSystemTime(AHORA);
  visibilidad = 'visible';
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibilidad });
  fetchFalso.mockReset();
  fetchFalso.mockImplementation(async () => respuestaJson(sesion(AHORA - 60_000)));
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

describe('useLatidoSesion', () => {
  it('consultaCadaMinutoConLaPestanaVisible', async () => {
    const { Envoltorio } = crearEnvoltorio();
    renderHook(() => useLatidoSesion(), { wrapper: Envoltorio });

    await avanzar(10);
    expect(consultasDelLatido()).toBe(1);
    await avanzar(60_000);
    expect(consultasDelLatido()).toBe(2);
    await avanzar(60_000);
    expect(consultasDelLatido()).toBe(3);
  });

  it('noConsultaConLaPestanaOculta', async () => {
    const { Envoltorio } = crearEnvoltorio();
    renderHook(() => useLatidoSesion(), { wrapper: Envoltorio });
    await avanzar(10);

    cambiarVisibilidad('hidden');
    await avanzar(5 * 60_000);

    expect(consultasDelLatido()).toBe(1);
  });

  it('alVolverAVerseConsultaDeInmediato', async () => {
    const { Envoltorio } = crearEnvoltorio();
    renderHook(() => useLatidoSesion(), { wrapper: Envoltorio });
    await avanzar(10);
    cambiarVisibilidad('hidden');
    await avanzar(3 * 60_000);

    cambiarVisibilidad('visible');
    await avanzar(10);

    expect(consultasDelLatido()).toBe(2);
  });

  it('calculaElTiempoRestante', async () => {
    fetchFalso.mockImplementation(async () => respuestaJson(sesion(AHORA - 13 * 60_000)));
    const { Envoltorio } = crearEnvoltorio();
    const { result } = renderHook(() => useLatidoSesion(), { wrapper: Envoltorio });

    await avanzar(10);
    expect(result.current.restanteMs).toBeGreaterThan(119_000);
    expect(result.current.restanteMs).toBeLessThanOrEqual(120_000);
    expect(result.current.sesion?.dispositivo).toBe('Chrome en Windows');

    await avanzarSegundos(30);
    expect(result.current.restanteMs).toBeLessThanOrEqual(90_000);
    expect(result.current.restanteMs).toBeGreaterThan(89_000);
  });

  it('seguirAquiRegistraActividadYVuelveAConsultar', async () => {
    const { Envoltorio } = crearEnvoltorio();
    const { result } = renderHook(() => useLatidoSesion(), { wrapper: Envoltorio });
    await avanzar(10);

    await act(async () => {
      await result.current.seguirAqui();
    });

    expect(fetchFalso.mock.calls.some(([url]) => url === '/api/auth/sesion/actividad')).toBe(true);
    expect(consultasDelLatido()).toBe(2);
  });
});
