import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago } from '../../../../pruebas/pagos';
import { usePagoPendiente } from './usePagoPendiente';

function pintar(id: number | null) {
  const { Envoltorio } = crearEnvoltorio();
  return renderHook(() => usePagoPendiente(id), { wrapper: Envoltorio });
}

async function avanzar(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('usePagoPendiente', () => {
  it('consultaConEsperaCreciente', async () => {
    const bff = simularBff({ '/api/pagos/verificacion': () => exito(pago({ estatus: 'EN_VERIFICACION' })) });
    pintar(41);

    await avanzar(4_900);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(0);
    await avanzar(100);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(1);
    expect(bff.llamadasA('/api/pagos/verificacion')[0]?.cuerpo).toEqual({ id: 41 });
    await avanzar(10_000);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(2);
    await avanzar(20_000);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(3);
    await avanzar(40_000 + 45_000);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(5);
    await avanzar(120_000);
    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(5);
  });

  it('seDetieneAlAplicarse', async () => {
    const bff = simularBff({ '/api/pagos/verificacion': () => exito(pago()) });
    const { result } = pintar(41);

    await avanzar(5_000);
    await avanzar(120_000);

    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(1);
    expect(result.current?.estatus).toBe('APLICADO');
  });

  it('unaFallaDeRedNoDetieneLasConsultas', async () => {
    let llamadas = 0;
    const bff = simularBff({
      '/api/pagos/verificacion': () => {
        llamadas += 1;
        if (llamadas === 1) {
          throw new TypeError('Failed to fetch');
        }
        return exito(pago({ estatus: 'RECHAZADO', numeroAutorizacion: null }));
      },
    });
    const { result } = pintar(41);

    await avanzar(5_000);
    await avanzar(10_000);

    expect(bff.llamadasA('/api/pagos/verificacion')).toHaveLength(2);
    expect(result.current?.estatus).toBe('RECHAZADO');
  });

  it('sinPagoNoConsulta', async () => {
    const bff = simularBff({ '/api/pagos/verificacion': () => exito(pago()) });
    pintar(null);

    await avanzar(130_000);

    expect(bff.llamadas).toHaveLength(0);
  });
});
