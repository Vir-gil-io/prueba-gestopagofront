import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Comprobante } from './Comprobante';

const filas = [
  { etiqueta: 'Servicio', valor: 'Telcel' },
  { etiqueta: 'Autorización', valor: '123456', datos: true },
];

describe('Comprobante', () => {
  it('muestraElSelloDelEstado', () => {
    const { rerender } = render(<Comprobante estado="APLICADA" filas={filas} />);
    expect(screen.getByText('APLICADA')).toHaveAttribute('data-estado', 'APLICADA');

    rerender(<Comprobante estado="EN VERIFICACIÓN" filas={filas} />);
    expect(screen.getByText('EN VERIFICACIÓN')).toBeInTheDocument();
  });

  it('losDatosUsanLaFuenteDeDatos', () => {
    render(
      <Comprobante estado="APLICADA" filas={filas}>
        <p>Extra</p>
      </Comprobante>,
    );

    expect(screen.getByText('123456')).toHaveClass('datos');
    expect(screen.getByText('Telcel')).not.toHaveClass('datos');
    expect(screen.getByText('Autorización').tagName).toBe('DT');
    expect(screen.getByText('Extra')).toBeInTheDocument();
  });
});
