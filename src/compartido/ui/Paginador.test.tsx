import { render, screen } from '@testing-library/react';
import { useState } from 'react';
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

  it('marcaNoDisponiblesAnteriorEnLaPrimeraYSiguienteEnLaUltima', async () => {
    const onCambiar = vi.fn();
    const { rerender } = render(<Paginador pagina={0} totalPaginas={3} onCambiar={onCambiar} />);
    expect(screen.getByRole('button', { name: 'Anterior' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('button', { name: 'Siguiente' })).not.toHaveAttribute('aria-disabled');

    rerender(<Paginador pagina={2} totalPaginas={3} onCambiar={onCambiar} />);
    expect(screen.getByRole('button', { name: 'Siguiente' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(onCambiar).not.toHaveBeenCalled();
  });

  it('elFocoSeQuedaEnSiguienteAlLlegarALaUltimaPagina', async () => {
    // Una lista que no mueve el foco al cambiar de página: el botón no debe soltarlo al quedar sin uso.
    function Lista() {
      const [pagina, setPagina] = useState(0);
      return <Paginador pagina={pagina} totalPaginas={2} onCambiar={setPagina} />;
    }
    render(<Lista />);
    const siguiente = screen.getByRole('button', { name: 'Siguiente' });

    await userEvent.click(siguiente);

    expect(screen.getByRole('navigation', { name: 'Paginación' })).toHaveTextContent('Página 2 de 2');
    expect(siguiente).toHaveAttribute('aria-disabled', 'true');
    expect(siguiente).toHaveFocus();
  });

  it('conUnaSolaPaginaNoSeMuestra', () => {
    const { container } = render(<Paginador pagina={0} totalPaginas={1} onCambiar={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });
});
