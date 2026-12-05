import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Paginador } from './Paginador';

describe('Paginador', () => {
  it('muestraPaginaActualYTotal', async () => {
    const onCambiar = vi.fn();
    render(<Paginador pagina={1} totalPaginas={5} onCambiar={onCambiar} />);

    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent('Página 2 de 5');
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await userEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(onCambiar.mock.calls).toEqual([[2], [0]]);
  });

  it('deshabilitaAnteriorEnLaPrimeraYSiguienteEnLaUltima', () => {
    const { rerender } = render(<Paginador pagina={0} totalPaginas={3} onCambiar={() => {}} />);
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeEnabled();

    rerender(<Paginador pagina={2} totalPaginas={3} onCambiar={() => {}} />);
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  });

  it('conUnaSolaPaginaNoSeMuestra', () => {
    const { container } = render(<Paginador pagina={0} totalPaginas={1} onCambiar={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
