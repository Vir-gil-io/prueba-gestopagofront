import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AvisoSinConexion } from './AvisoSinConexion';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AvisoSinConexion', () => {
  it('apareceAlPerderLaRedYSeVaAlVolver', () => {
    const enLinea = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<AvisoSinConexion />);
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument();

    enLinea.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión. Te avisaremos cuando vuelva la red.');

    enLinea.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/Sin conexión/)).not.toBeInTheDocument();
  });

  it('alVolverLaRedLoAvisaYElAvisoSeVaSolo', () => {
    vi.useFakeTimers();
    const enLinea = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    render(<AvisoSinConexion />);
    expect(screen.getByRole('status')).toHaveTextContent('Sin conexión. Te avisaremos cuando vuelva la red.');

    enLinea.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByRole('status')).toHaveTextContent('Volvió la conexión.');

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    // Vacía, la región se oculta con CSS: se busca también entre lo oculto.
    expect(screen.getByRole('status', { hidden: true })).toBeEmptyDOMElement();
    vi.useRealTimers();
  });

  it('conRedDesdeElInicioNoAnunciaNada', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    render(<AvisoSinConexion />);
    // Vacía, la región se oculta con CSS: se busca también entre lo oculto.
    expect(screen.getByRole('status', { hidden: true })).toBeEmptyDOMElement();
  });
});
