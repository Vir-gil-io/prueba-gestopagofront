import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { MetodoSegundoFactor } from '@/compartido/contrato/autenticacion';
import { SelectorMetodo } from './SelectorMetodo';

function Prueba({ metodos }: { metodos: MetodoSegundoFactor[] }) {
  const [elegido, setElegido] = useState<MetodoSegundoFactor>(metodos[0] ?? 'CORREO');
  return (
    <SelectorMetodo metodos={metodos} elegido={elegido} onElegir={setElegido}>
      <p>Panel de {elegido}</p>
    </SelectorMetodo>
  );
}

describe('SelectorMetodo', () => {
  it('lasFlechasMuevenElFocoYEnterElige', async () => {
    const usuario = userEvent.setup();
    render(<Prueba metodos={['TOTP', 'CORREO', 'RECUPERACION']} />);
    const totp = screen.getByRole('tab', { name: 'App autenticadora' });
    const correo = screen.getByRole('tab', { name: 'Código por correo' });
    const recuperacion = screen.getByRole('tab', { name: 'Código de recuperación' });
    expect(totp).toHaveAttribute('tabindex', '0');
    expect(correo).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel', { name: 'App autenticadora' })).toHaveTextContent('Panel de TOTP');

    totp.focus();
    await usuario.keyboard('{ArrowRight}');
    expect(correo).toHaveFocus();
    // Elegir el correo envía un código: moverse con las flechas no elige.
    expect(totp).toHaveAttribute('aria-selected', 'true');
    await usuario.keyboard('{Enter}');
    expect(correo).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Código por correo' })).toHaveTextContent('Panel de CORREO');

    await usuario.keyboard('{End}');
    expect(recuperacion).toHaveFocus();
    await usuario.keyboard('{ArrowRight}');
    expect(totp).toHaveFocus();
    await usuario.keyboard('{ArrowLeft}');
    expect(recuperacion).toHaveFocus();
    await usuario.keyboard('{Home}');
    expect(totp).toHaveFocus();
    await usuario.keyboard(' ');
    expect(totp).toHaveAttribute('aria-selected', 'true');
  });

  it('conUnSoloMetodoNoMuestraPestanas', () => {
    render(<Prueba metodos={['CORREO']} />);

    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('Panel de CORREO')).toBeInTheDocument();
  });
});
