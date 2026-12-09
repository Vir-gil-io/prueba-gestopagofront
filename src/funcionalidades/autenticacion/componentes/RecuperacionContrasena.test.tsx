import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { RecuperacionContrasena } from './RecuperacionContrasena';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

const SOLICITUD = '/api/auth/contrasena/recuperacion';
const RESTABLECIMIENTO = '/api/auth/contrasena/restablecimiento';
const NUEVA = 'Nueva#Clave2026';

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<RecuperacionContrasena />, { wrapper: Envoltorio });
  return userEvent.setup();
}

async function pedirCodigo(usuario: ReturnType<typeof userEvent.setup>, correo = 'juan@correo.com') {
  await usuario.type(screen.getByLabelText('Correo'), correo);
  await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));
  await screen.findByLabelText('Código del correo');
}

async function llenarSegundoPaso(usuario: ReturnType<typeof userEvent.setup>, codigo = '123456', confirmacion = NUEVA) {
  await usuario.type(screen.getByLabelText('Código del correo'), codigo);
  await usuario.type(screen.getByLabelText('Contraseña nueva'), NUEVA);
  await usuario.type(screen.getByLabelText('Confirma la contraseña nueva'), confirmacion);
  await usuario.click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('RecuperacionContrasena', () => {
  it('pideElCodigoConElCorreoNormalizadoYPasaAlSegundoPaso', async () => {
    const bff = simularBff({ [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }) });
    const usuario = pintar();

    await pedirCodigo(usuario, '  Juan@Correo.com ');

    expect(bff.llamadasA(SOLICITUD)[0]?.cuerpo).toEqual({ correo: 'juan@correo.com' });
    expect(screen.getByRole('status')).toHaveTextContent(
      'Si juan@correo.com está registrado, te enviamos un código de 6 dígitos. Vence en 10 minutos.',
    );
    expect(screen.getByRole('status')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Reenviar código en 1:00' })).toBeDisabled();
  });

  it('sinCorreoNoLlamaAlServidor', async () => {
    const bff = simularBff({ [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }) });
    const usuario = pintar();

    await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

    expect(await screen.findByText('Escribe tu correo.')).toBeInTheDocument();
    expect(bff.llamadasA(SOLICITUD)).toHaveLength(0);
  });

  it('elLimiteDeSolicitudesSeMuestraComoAviso', async () => {
    simularBff({ [SOLICITUD]: () => fallo(429, 'DEMASIADAS_SOLICITUDES', 'Hiciste muchas solicitudes. Espera un momento.') });
    const usuario = pintar();

    await usuario.type(screen.getByLabelText('Correo'), 'juan@correo.com');
    await usuario.click(screen.getByRole('button', { name: 'Enviar código' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Hiciste muchas solicitudes. Espera un momento.');
    expect(screen.queryByLabelText('Código del correo')).not.toBeInTheDocument();
  });

  it('alRestablecerVuelveAlIngresoConElAviso', async () => {
    const bff = simularBff({
      [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }),
      [RESTABLECIMIENTO]: () => exito({}),
    });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await llenarSegundoPaso(usuario, ' 123 456');

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/ingresar?motivo=CONTRASENA_RESTABLECIDA'));
    expect(bff.llamadasA(RESTABLECIMIENTO)[0]?.cuerpo).toEqual({ correo: 'juan@correo.com', codigo: '123456', nueva: NUEVA });
  });

  it('codigoIncorrectoSeMarcaEnSuCampo', async () => {
    simularBff({
      [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }),
      [RESTABLECIMIENTO]: () => fallo(422, 'CODIGO_INCORRECTO', 'El código no es correcto. Te quedan 4 intentos'),
    });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await llenarSegundoPaso(usuario, '000000');

    expect(await screen.findByText('El código no es correcto. Te quedan 4 intentos')).toBeInTheDocument();
    expect(screen.getByLabelText('Código del correo')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Código del correo')).toHaveFocus();
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('codigoQueYaNoSirvePideUnoNuevoEnSuCampo', async () => {
    simularBff({
      [SOLICITUD]: () => exito({ reenviarEnSegundos: 0, expiraEn: 600 }),
      [RESTABLECIMIENTO]: () =>
        fallo(422, 'CODIGO_NO_VIGENTE', 'Este código ya no sirve: venció, ya se usó o se agotaron sus intentos. Pide uno nuevo'),
    });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await llenarSegundoPaso(usuario);

    expect(await screen.findByText(/Este código ya no sirve/)).toBeInTheDocument();
    expect(screen.getByLabelText('Código del correo')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Reenviar código' })).toBeEnabled();
  });

  it('reenviarPideOtroCodigoAlMismoCorreo', async () => {
    const bff = simularBff({ [SOLICITUD]: () => exito({ reenviarEnSegundos: 0, expiraEn: 600 }) });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await usuario.click(screen.getByRole('button', { name: 'Reenviar código' }));

    await waitFor(() => expect(bff.llamadasA(SOLICITUD)).toHaveLength(2));
    expect(bff.llamadasA(SOLICITUD)[1]?.cuerpo).toEqual({ correo: 'juan@correo.com' });
    expect(await screen.findByText(/Te enviamos un código nuevo/)).toBeInTheDocument();
  });

  it('lasContrasenasDebenCoincidir', async () => {
    const bff = simularBff({ [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }) });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await llenarSegundoPaso(usuario, '123456', 'Otra#Clave2026');

    expect(await screen.findByText('Las contraseñas no coinciden.')).toBeInTheDocument();
    expect(bff.llamadasA(RESTABLECIMIENTO)).toHaveLength(0);
  });

  it('usarOtroCorreoRegresaAlPrimerPaso', async () => {
    simularBff({ [SOLICITUD]: () => exito({ reenviarEnSegundos: 60, expiraEn: 600 }) });
    const usuario = pintar();
    await pedirCodigo(usuario);

    await usuario.click(screen.getByRole('button', { name: 'Usar otro correo' }));

    expect(screen.getByLabelText('Correo')).toHaveValue('juan@correo.com');
    expect(screen.queryByLabelText('Código del correo')).not.toBeInTheDocument();
  });
});
