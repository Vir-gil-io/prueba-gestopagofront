import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { Boton } from './Boton';
import { Dialogo } from './Dialogo';

function Prueba() {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton onClick={() => setAbierto(true)}>Abrir</Boton>
      <Dialogo
        abierto={abierto}
        titulo="Ya tienes una sesión abierta"
        descripcion="Si continúas, cerraremos la sesión de tu celular."
        onCerrar={() => setAbierto(false)}
        acciones={<Boton onClick={() => setAbierto(false)}>Cancelar</Boton>}
      >
        <p>Contenido</p>
      </Dialogo>
    </>
  );
}

describe('Dialogo', () => {
  it('escapeCierraYDevuelveElFoco', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const abrir = screen.getByRole('button', { name: 'Abrir' });

    await usuario.click(abrir);
    expect(screen.getByRole('dialog')).toBeVisible();
    await usuario.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(abrir).toHaveFocus();
  });

  it('tieneNombreAccesible', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);

    await usuario.click(screen.getByRole('button', { name: 'Abrir' }));

    const dialogo = screen.getByRole('dialog', { name: 'Ya tienes una sesión abierta' });
    expect(dialogo).toHaveAccessibleDescription('Si continúas, cerraremos la sesión de tu celular.');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
  });
});
