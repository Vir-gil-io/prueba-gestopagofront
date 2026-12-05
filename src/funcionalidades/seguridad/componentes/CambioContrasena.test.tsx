import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { CambioContrasena } from './CambioContrasena';

const NUEVA = 'Ventanilla#2026';

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<CambioContrasena />, { wrapper: Envoltorio });
  return { usuario: userEvent.setup() };
}

async function llenar(usuario: ReturnType<typeof userEvent.setup>, actual: string, nueva = NUEVA, confirmacion = nueva) {
  await usuario.type(screen.getByLabelText('Contraseña actual'), actual);
  await usuario.type(screen.getByLabelText('Contraseña nueva'), nueva);
  await usuario.type(screen.getByLabelText('Confirma la contraseña nueva'), confirmacion);
  await usuario.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

describe('CambioContrasena', () => {
  it('requisitosDeLaNuevaContrasenaSeMarcanEnVivo', async () => {
    simularBff({});
    const { usuario } = pintar();

    await usuario.type(screen.getByLabelText('Contraseña nueva'), 'Ab1');

    expect(screen.getByText(/^Una letra mayúscula/)).toHaveTextContent('cumplido');
    expect(screen.getByText(/^Un número/)).toHaveTextContent('cumplido');
    expect(screen.getByText(/^Al menos 8 caracteres/)).toHaveTextContent('pendiente');
    expect(screen.getByText(/^Un carácter especial/)).toHaveTextContent('pendiente');
  });

  it('contrasenaActualIncorrectaSeMarcaEnSuCampo', async () => {
    simularBff({
      '/api/auth/contrasena/cambio': () =>
        fallo(422, 'CONTRASENA_ACTUAL_INCORRECTA', 'La contraseña actual no es correcta.'),
    });
    const { usuario } = pintar();

    await llenar(usuario, 'Equivocada#1');

    expect(await screen.findByText('La contraseña actual no es correcta.')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña actual')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Contraseña actual')).toHaveFocus();
  });

  it('laPoliticaDelServidorSeMarcaEnLaNueva', async () => {
    simularBff({
      '/api/auth/contrasena/cambio': () =>
        fallo(400, 'ERROR_VALIDACION', 'Revisa los datos.', {
          errores: [{ campo: 'nueva', mensaje: 'La contraseña nueva no puede ser igual a la actual.' }],
        }),
    });
    const { usuario } = pintar();

    await llenar(usuario, NUEVA);

    expect(await screen.findByText('La contraseña nueva no puede ser igual a la actual.')).toBeInTheDocument();
    expect(screen.getByLabelText('Contraseña nueva')).toHaveAttribute('aria-invalid', 'true');
  });

  it('laConfirmacionDebeCoincidir', async () => {
    const bff = simularBff({ '/api/auth/contrasena/cambio': () => exito({}) });
    const { usuario } = pintar();

    await llenar(usuario, 'Actual#2025', NUEVA, 'Otra#20266');

    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/contrasena/cambio')).toHaveLength(0);
  });

  it('cambioExitosoAvisaYLimpiaElFormulario', async () => {
    const bff = simularBff({ '/api/auth/contrasena/cambio': () => exito({}) });
    const { usuario } = pintar();

    await llenar(usuario, 'Actual#2025');

    expect(await screen.findByText('Cambiamos tu contraseña. Te enviamos un aviso a tu correo.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/contrasena/cambio')[0]?.cuerpo).toEqual({ actual: 'Actual#2025', nueva: NUEVA });
    expect(screen.getByLabelText('Contraseña actual')).toHaveValue('');
    expect(screen.getByLabelText('Contraseña nueva')).toHaveValue('');
  });
});
