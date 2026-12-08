import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CODIGOS } from '../../../../pruebas/sesion';
import { CodigosRecuperacion } from './CodigosRecuperacion';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CodigosRecuperacion', () => {
  it('muestraLosDiezCodigos', () => {
    render(<CodigosRecuperacion codigos={CODIGOS} onListo={vi.fn()} />);

    const lista = screen.getByRole('list', { name: 'Códigos de recuperación' });
    expect(within(lista).getAllByRole('listitem').map((item) => item.textContent)).toEqual(CODIGOS);
  });

  it('alAparecerElFocoVaAlTitulo', () => {
    // El botón que los pidió desaparece: sin esto el foco cae al <body> y el lector de pantalla no anuncia nada.
    render(<CodigosRecuperacion codigos={CODIGOS} onListo={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Guarda tus códigos de recuperación' })).toHaveFocus();
  });

  it('losCodigosNoSeCierranSinConfirmarQueSeGuardaron', async () => {
    const usuario = userEvent.setup();
    const onListo = vi.fn();
    render(<CodigosRecuperacion codigos={CODIGOS} onListo={onListo} />);
    const listo = screen.getByRole('button', { name: 'Listo' });

    expect(listo).toBeDisabled();
    await usuario.click(listo);
    expect(onListo).not.toHaveBeenCalled();

    await usuario.click(screen.getByRole('checkbox', { name: 'Guardé mis códigos en un lugar seguro' }));
    expect(listo).toBeEnabled();
    await usuario.click(listo);

    expect(onListo).toHaveBeenCalledTimes(1);
  });

  it('copiarLlevaLosDiezCodigosAlPortapapeles', async () => {
    const usuario = userEvent.setup();
    render(<CodigosRecuperacion codigos={CODIGOS} onListo={vi.fn()} />);

    await usuario.click(screen.getByRole('button', { name: 'Copiar códigos' }));

    expect(await navigator.clipboard.readText()).toBe(CODIGOS.join('\n'));
    expect(await screen.findByText('Copiamos los códigos.')).toBeInTheDocument();
  });

  it('descargarGuardaUnArchivoDeTexto', async () => {
    const usuario = userEvent.setup();
    const crear = vi.fn((_: Blob) => 'blob:codigos');
    const revocar = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: crear, revokeObjectURL: revocar }));
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    render(<CodigosRecuperacion codigos={CODIGOS} onListo={vi.fn()} />);

    await usuario.click(screen.getByRole('button', { name: 'Descargar' }));

    const archivo = crear.mock.calls[0]?.[0];
    expect(archivo?.type).toBe('text/plain;charset=utf-8');
    expect(await archivo?.text()).toContain(CODIGOS[9]);
    const enlace = clic.mock.contexts[0] as HTMLAnchorElement;
    expect(enlace.download).toBe('codigos-recuperacion-ventanilla.txt');
    expect(revocar).toHaveBeenCalledWith('blob:codigos');
  });
});
