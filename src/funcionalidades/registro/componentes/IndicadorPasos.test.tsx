import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IndicadorPasos } from './IndicadorPasos';

describe('IndicadorPasos', () => {
  it('marcaElPasoActualYLosCompletados', () => {
    render(<IndicadorPasos pasos={['Identidad', 'Contacto', 'Domicilio']} actual={1} />);

    expect(screen.getByText('Paso 2 de 3')).toBeInTheDocument();
    const pasos = within(screen.getByRole('list', { name: 'Pasos del registro' })).getAllByRole('listitem');
    expect(pasos[1]).toHaveAttribute('aria-current', 'step');
    expect(pasos[0]).toHaveTextContent('Identidad (completado)');
    expect(pasos[2]).not.toHaveAttribute('aria-current');
  });
});
