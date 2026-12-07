import { useMutation, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { crearEnvoltorio } from '../../../pruebas/consultas';
import { CLAVE_SESION } from './clienteConsultas';
import { ErrorApi } from './ErrorApi';

const reemplazada = new ErrorApi(401, 'SESION_REEMPLAZADA', 'Iniciaste sesión en otro dispositivo.');
const expirada = new ErrorApi(401, 'SESION_EXPIRADA', 'Tu sesión expiró; inicia sesión de nuevo');

function sesionGuardada(ultimoUso: string, expiraMaximo: string) {
  return { plataforma: 'WEB', dispositivo: 'Chrome en Windows', inicio: '2026-12-05T10:00:00Z', ultimoUso, expiraMaximo };
}

describe('crearClienteConsultas', () => {
  it('un401RedirigeAIngresarConElMotivo', async () => {
    const { Envoltorio, redirigir } = crearEnvoltorio();

    renderHook(() => useQuery({ queryKey: ['x'], queryFn: () => Promise.reject(reemplazada) }), { wrapper: Envoltorio });

    await waitFor(() => expect(redirigir).toHaveBeenCalledWith('/ingresar?motivo=SESION_REEMPLAZADA'));
  });

  it('unaSesionVencidaPorInactividadLoDiceAlRedirigir', async () => {
    const { Envoltorio, cliente, redirigir } = crearEnvoltorio();
    cliente.setQueryData(CLAVE_SESION, sesionGuardada('2026-12-05T12:00:00Z', '2026-12-05T18:00:00Z'));

    renderHook(() => useQuery({ queryKey: ['a'], queryFn: () => Promise.reject(expirada) }), { wrapper: Envoltorio });

    await waitFor(() => expect(redirigir).toHaveBeenCalledWith('/ingresar?motivo=SESION_INACTIVIDAD'));
  });

  it('unaSesionQueLlegoASuLimiteLoDiceAlRedirigir', async () => {
    // En uso hasta el final: los 15 min sin uso caerían después de la duración máxima.
    const { Envoltorio, cliente, redirigir } = crearEnvoltorio();
    cliente.setQueryData(CLAVE_SESION, sesionGuardada('2026-12-05T17:55:00Z', '2026-12-05T18:00:00Z'));

    renderHook(() => useQuery({ queryKey: ['b'], queryFn: () => Promise.reject(expirada) }), { wrapper: Envoltorio });

    await waitFor(() => expect(redirigir).toHaveBeenCalledWith('/ingresar?motivo=SESION_LIMITE'));
  });

  it('sinDatosDeLaSesionElVencimientoNoInventaUnaCausa', async () => {
    const { Envoltorio, redirigir } = crearEnvoltorio();

    renderHook(() => useQuery({ queryKey: ['c'], queryFn: () => Promise.reject(expirada) }), { wrapper: Envoltorio });

    await waitFor(() => expect(redirigir).toHaveBeenCalledWith('/ingresar?motivo=SESION_EXPIRADA'));
  });

  it('usuarioInactivoTambienRedirige', async () => {
    const { Envoltorio, redirigir } = crearEnvoltorio();
    const { result } = renderHook(
      () => useMutation({ mutationFn: () => Promise.reject(new ErrorApi(403, 'USUARIO_INACTIVO', 'Inactivo')) }),
      { wrapper: Envoltorio },
    );

    act(() => result.current.mutate());

    await waitFor(() => expect(redirigir).toHaveBeenCalledWith('/ingresar?motivo=USUARIO_INACTIVO'));
  });

  it('un401ConManejarSesionFalseNoRedirige', async () => {
    const { Envoltorio, redirigir } = crearEnvoltorio();
    const { result } = renderHook(
      () =>
        useQuery({ queryKey: ['y'], queryFn: () => Promise.reject(reemplazada), meta: { manejarSesion: false } }),
      { wrapper: Envoltorio },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(redirigir).not.toHaveBeenCalled();
  });

  it('otrosErroresNoRedirigen', async () => {
    const { Envoltorio, redirigir } = crearEnvoltorio();
    const { result } = renderHook(
      () => useQuery({ queryKey: ['z'], queryFn: () => Promise.reject(new ErrorApi(422, 'SALDO_INSUFICIENTE', 'Sin saldo')) }),
      { wrapper: Envoltorio },
    );

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(redirigir).not.toHaveBeenCalled();
  });

  it('lasMutacionesNuncaSeReintentan', async () => {
    const { Envoltorio } = crearEnvoltorio();
    const funcion = vi.fn(() => Promise.reject(new ErrorApi(504, 'BFF_TIEMPO_AGOTADO', 'Tardó')));
    const { result } = renderHook(() => useMutation({ mutationFn: funcion }), { wrapper: Envoltorio });

    act(() => result.current.mutate());

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(funcion).toHaveBeenCalledTimes(1);
  });

  it('lasConsultasSoloReintentanFallasDelServidor', async () => {
    const { Envoltorio, cliente } = crearEnvoltorio();
    const reintentar = cliente.getDefaultOptions().queries?.retry as (intentos: number, error: unknown) => boolean;

    expect(reintentar(0, new ErrorApi(503, 'X', 'x'))).toBe(true);
    expect(reintentar(1, new ErrorApi(0, 'SIN_CONEXION', 'x'))).toBe(true);
    expect(reintentar(2, new ErrorApi(503, 'X', 'x'))).toBe(false);
    expect(reintentar(0, new ErrorApi(404, 'X', 'x'))).toBe(false);
    expect(reintentar(0, new Error('otra'))).toBe(false);
    expect(Envoltorio).toBeDefined();
  });

  it('unaRespuestaCorrectaCuentaComoActividad', async () => {
    const { Envoltorio, cliente } = crearEnvoltorio();
    cliente.setQueryData(CLAVE_SESION, { ultimoUso: '2020-01-01T00:00:00.000Z', dispositivo: 'Chrome en Windows' });
    const antes = Date.now();

    const { result } = renderHook(() => useQuery({ queryKey: ['catalogo'], queryFn: () => Promise.resolve([]) }), {
      wrapper: Envoltorio,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const sesion = cliente.getQueryData<{ ultimoUso: string; dispositivo: string }>(CLAVE_SESION);
    expect(Date.parse(sesion?.ultimoUso ?? '')).toBeGreaterThanOrEqual(antes);
    expect(sesion?.dispositivo).toBe('Chrome en Windows');
  });

  it('unaRespuestaAMenosDeUnMinutoDelUltimoUsoNoLoMueve', async () => {
    // Spring solo escribe ultimo_uso si pasó un minuto: moverlo aquí haría la cuenta regresiva más larga que la real.
    const { Envoltorio, cliente } = crearEnvoltorio();
    const hace30Segundos = new Date(Date.now() - 30_000).toISOString();
    cliente.setQueryData(CLAVE_SESION, { ultimoUso: hace30Segundos, dispositivo: 'Chrome en Windows' });

    const { result } = renderHook(() => useQuery({ queryKey: ['historial'], queryFn: () => Promise.resolve([]) }), {
      wrapper: Envoltorio,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cliente.getQueryData<{ ultimoUso: string }>(CLAVE_SESION)?.ultimoUso).toBe(hace30Segundos);
  });

  it('elLatidoNoCuentaComoActividad', async () => {
    const { Envoltorio, cliente } = crearEnvoltorio();
    const sesion = { ultimoUso: '2026-12-05T11:00:00.000Z' };

    const { result } = renderHook(() => useQuery({ queryKey: CLAVE_SESION, queryFn: () => Promise.resolve(sesion) }), {
      wrapper: Envoltorio,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cliente.getQueryData(CLAVE_SESION)).toEqual(sesion);
  });
});
