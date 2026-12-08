import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Sesion } from '@/compartido/contrato/comun';
import { DialogoSesionActiva } from './DialogoSesionActiva';

const WEB_DE_AYER: Sesion = {
  plataforma: 'WEB',
  dispositivo: 'Firefox en macOS',
  inicio: '2026-12-03T16:42:00Z',
  ultimoUso: '2026-12-05T17:00:00Z',
  expiraMaximo: '2026-12-06T00:42:00Z',
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T18:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DialogoSesionActiva', () => {
  it('sesionDeOtroDiaMuestraLaFecha', () => {
    render(<DialogoSesionActiva sesion={WEB_DE_AYER} confirmando={false} onConfirmar={() => {}} onCancelar={() => {}} />);

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Tienes una sesión abierta en otro navegador desde el 3 de diciembre a las 10:42 (Firefox en macOS).',
    );
  });

  it('sesionSinNombreDeDispositivoNoMuestraParentesis', () => {
    render(
      <DialogoSesionActiva sesion={{ ...WEB_DE_AYER, dispositivo: null }} confirmando={false} onConfirmar={() => {}} onCancelar={() => {}} />,
    );

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Tienes una sesión abierta en otro navegador desde el 3 de diciembre a las 10:42.',
    );
  });

  it('mientrasConfirmaNoSePuedeCancelarNiRepetir', async () => {
    const onCancelar = vi.fn();
    render(<DialogoSesionActiva sesion={WEB_DE_AYER} confirmando onConfirmar={() => {}} onCancelar={onCancelar} />);

    expect(screen.getByRole('button', { name: 'Cerrar la otra sesión y entrar' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    await userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).keyboard('{Escape}');
    expect(onCancelar).not.toHaveBeenCalled();
  });
});
