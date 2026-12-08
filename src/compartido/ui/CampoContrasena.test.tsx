import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { requisitosContrasena } from '@/compartido/validacion/contrasena';
import { CampoContrasena } from './CampoContrasena';

function Prueba() {
  const [valor, setValor] = useState('');
  return (
    <CampoContrasena
      id="nueva"
      etiqueta="Contraseña nueva"
      value={valor}
      onChange={(evento) => setValor(evento.target.value)}
      requisitos={requisitosContrasena(valor)}
    />
  );
}

describe('CampoContrasena', () => {
  it('muestraYOcultaLaContrasena', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const campo = screen.getByLabelText('Contraseña nueva');
    const boton = screen.getByRole('button', { name: 'Mostrar contraseña' });

    expect(campo).toHaveAttribute('type', 'password');
    await usuario.click(boton);

    expect(campo).toHaveAttribute('type', 'text');
    expect(boton).toHaveAttribute('aria-pressed', 'true');
  });

  it('listaLosRequisitosEnVivo', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);

    await usuario.type(screen.getByLabelText('Contraseña nueva'), 'a1');

    expect(screen.getByText(/^Una letra minúscula/)).toHaveTextContent('cumplido');
    expect(screen.getByText(/^Un número/)).toHaveTextContent('cumplido');
    expect(screen.getByText(/^Una letra mayúscula/)).toHaveTextContent('pendiente');
  });

  it('sinRequisitosNoMuestraLaLista', () => {
    render(<CampoContrasena id="confirma" etiqueta="Confirma" textoMostrar="Mostrar confirmación" />);

    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mostrar confirmación' })).toBeInTheDocument();
  });
});
