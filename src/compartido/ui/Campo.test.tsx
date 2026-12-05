import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Campo } from './Campo';

describe('Campo', () => {
  it('conectaAyudaYErrorConAriaDescribedby', () => {
    render(
      <Campo id="curp" etiqueta="CURP" ayuda="18 caracteres, como aparece en tu acta" error="La CURP no es válida">
        <input />
      </Campo>,
    );
    const control = screen.getByLabelText('CURP');

    expect(control).toHaveAttribute('id', 'curp');
    expect(control).toHaveAccessibleDescription('18 caracteres, como aparece en tu acta La CURP no es válida');
  });

  it('marcaAriaInvalidSoloConError', () => {
    const { rerender } = render(
      <Campo id="correo" etiqueta="Correo">
        <input />
      </Campo>,
    );
    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-describedby');

    rerender(
      <Campo id="correo" etiqueta="Correo" error="Escribe un correo válido">
        <input />
      </Campo>,
    );
    expect(screen.getByLabelText('Correo')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('Escribe un correo válido')).toBeInTheDocument();
  });
});
