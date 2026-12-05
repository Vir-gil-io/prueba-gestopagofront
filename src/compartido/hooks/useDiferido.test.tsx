import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDiferido } from './useDiferido';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useDiferido', () => {
  it('entregaElUltimoValorTrasLaEspera', () => {
    const { result, rerender } = renderHook(({ valor }) => useDiferido(valor, 300), { initialProps: { valor: 'te' } });
    expect(result.current).toBe('te');

    rerender({ valor: 'tel' });
    rerender({ valor: 'telc' });
    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(result.current).toBe('te');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current).toBe('telc');
  });
});
