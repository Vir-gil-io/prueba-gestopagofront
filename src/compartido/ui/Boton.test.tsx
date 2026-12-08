import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Boton } from './Boton';

describe('Boton', () => {
  it('cargandoDeshabilitaYAnunciaOcupado', () => {
    render(<Boton cargando>Pagar $50.00</Boton>);
    const boton = screen.getByRole('button', { name: /Pagar \$50\.00/ });

    expect(boton).toBeDisabled();
    expect(boton).toHaveAttribute('aria-busy', 'true');
  });

  it('conservaElTextoMientrasCarga', () => {
    const { rerender } = render(<Boton>Pagar $50.00</Boton>);
    expect(screen.getByRole('button')).toHaveTextContent('Pagar $50.00');
    expect(screen.getByRole('button')).not.toHaveAttribute('aria-busy');

    rerender(<Boton cargando>Pagar $50.00</Boton>);
    expect(screen.getByRole('button')).toHaveTextContent('Pagar $50.00');
  });

  it('usaTypeButtonPorOmisionYLaVariante', () => {
    render(<Boton variante="peligro">Desactivar</Boton>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
    expect(screen.getByRole('button')).toHaveClass('peligro');
  });
});
