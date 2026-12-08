import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SelectorPais } from './SelectorPais';

const PAISES = [
  { codigo: 'MX', nombre: 'México' },
  { codigo: 'AR', nombre: 'Argentina' },
  { codigo: 'PE', nombre: 'Perú' },
  { codigo: 'PY', nombre: 'Paraguay' },
  { codigo: 'CI', nombre: 'Côte d’Ivoire' },
];

function Prueba({ inicial = 'México' }: { inicial?: string }) {
  const [valor, setValor] = useState(inicial);
  return (
    <>
      <label htmlFor="pais">País</label>
      <SelectorPais id="pais" paises={PAISES} valor={valor} onCambiar={setValor} />
      <p>Elegido: {valor}</p>
    </>
  );
}

describe('SelectorPais', () => {
  it('muestraElValorElegido', () => {
    render(<Prueba />);

    const combo = screen.getByRole('combobox', { name: 'País' });
    expect(combo).toHaveValue('México');
    expect(combo).toHaveAttribute('aria-expanded', 'false');
  });

  it('filtraSinImportarAcentos', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const combo = screen.getByRole('combobox', { name: 'País' });

    await usuario.clear(combo);
    await usuario.type(combo, 'peru');

    expect(combo).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('option').map((opcion) => opcion.textContent)).toEqual(['Perú']);
    await usuario.clear(combo);
    await usuario.type(combo, 'cote');
    expect(screen.getAllByRole('option').map((opcion) => opcion.textContent)).toEqual(['Côte d’Ivoire']);
  });

  it('seManejaConTeclado', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const combo = screen.getByRole('combobox', { name: 'País' });

    await usuario.clear(combo);
    await usuario.type(combo, 'p');
    await usuario.keyboard('{ArrowDown}');
    expect(combo).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: 'Perú' }).id);
    await usuario.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Paraguay' })).toHaveAttribute('aria-selected', 'true');
    await usuario.keyboard('{Enter}');

    expect(combo).toHaveValue('Paraguay');
    expect(combo).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Elegido: Paraguay')).toBeInTheDocument();
  });

  it('escapeCierraYRegresaAlValorElegido', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const combo = screen.getByRole('combobox', { name: 'País' });

    await usuario.clear(combo);
    await usuario.type(combo, 'arg');
    await usuario.keyboard('{Escape}');

    expect(combo).toHaveValue('México');
    expect(combo).toHaveAttribute('aria-expanded', 'false');
  });

  it('unTextoQueNoEsPaisSeDescartaAlSalir', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const combo = screen.getByRole('combobox', { name: 'País' });

    await usuario.clear(combo);
    await usuario.type(combo, 'Atlántida');
    await usuario.tab();

    expect(combo).toHaveValue('México');
    expect(screen.getByText('Elegido: México')).toBeInTheDocument();
  });

  it('elegirConElRatonFunciona', async () => {
    const usuario = userEvent.setup();
    render(<Prueba />);
    const combo = screen.getByRole('combobox', { name: 'País' });

    await usuario.clear(combo);
    await usuario.type(combo, 'arg');
    await usuario.click(screen.getByRole('option', { name: 'Argentina' }));

    expect(combo).toHaveValue('Argentina');
    expect(screen.getByText('Elegido: Argentina')).toBeInTheDocument();
  });
});
