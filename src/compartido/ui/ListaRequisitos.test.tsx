import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ListaRequisitos } from './ListaRequisitos';

describe('ListaRequisitos', () => {
  it('anunciaLosCambiosConAriaLive', () => {
    render(<ListaRequisitos titulo="Tu contraseña necesita" requisitos={[{ texto: '8 caracteres o más', cumplido: false }]} />);

    expect(screen.getByRole('list', { name: 'Tu contraseña necesita' }).closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  });

  it('cadaRequisitoDiceSiSeCumple', () => {
    render(
      <ListaRequisitos
        titulo="Tu contraseña necesita"
        requisitos={[
          { texto: '8 caracteres o más', cumplido: true },
          { texto: 'Una mayúscula', cumplido: false },
        ]}
      />,
    );
    const elementos = screen.getAllByRole('listitem');

    expect(elementos[0]).toHaveTextContent('8 caracteres o más: cumplido');
    expect(elementos[1]).toHaveTextContent('Una mayúscula: pendiente');
  });
});
