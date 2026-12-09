import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { CLAVE_VERIFICACION } from '../estadoVerificacion';
import { FormularioIngreso } from './FormularioIngreso';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

const DESAFIO = { metodos: ['CORREO', 'TOTP'], expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' };
const ACCESO_CLIENTE = { rol: 'CLIENTE', nombre: 'Juan Perez', destino: '/catalogo' };
const SESION_MOVIL = {
  plataforma: 'MOVIL',
  dispositivo: 'App Android (Pixel 7)',
  inicio: '2026-12-05T16:42:00Z',
  ultimoUso: '2026-12-05T17:50:00Z',
  expiraMaximo: '2026-12-06T00:42:00Z',
};

async function ingresar(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.type(screen.getByLabelText('Correo'), 'juan@gmail.com');
  await usuario.type(screen.getByLabelText('Contraseña'), 'Secreta#2026');
  await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));
}

function pintar(props: Partial<Parameters<typeof FormularioIngreso>[0]> = {}) {
  const { Envoltorio, redirigir } = crearEnvoltorio();
  render(<FormularioIngreso motivo={null} registroListo={false} siguiente={null} {...props} />, { wrapper: Envoltorio });
  return { redirigir, usuario: userEvent.setup() };
}

beforeEach(() => {
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('FormularioIngreso', () => {
  it('noMuestraErroresMientrasSeEscribeLaPrimeraVez', async () => {
    const { usuario } = pintar();

    await usuario.type(screen.getByLabelText('Correo'), 'juan@');

    expect(screen.queryByText(/Escribe un correo válido/)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).not.toHaveAttribute('aria-invalid');
  });

  it('correoInvalidoSeMarcaAlSalirDelCampo', async () => {
    const { usuario } = pintar();

    await usuario.type(screen.getByLabelText('Correo'), 'juan@');
    await usuario.tab();

    expect(await screen.findByText('Escribe un correo válido, como nombre@dominio.com.')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveAttribute('aria-invalid', 'true');

    await usuario.type(screen.getByLabelText('Correo'), 'gmail.com');
    await waitFor(() => expect(screen.queryByText(/Escribe un correo válido/)).not.toBeInTheDocument());
  });

  it('alEnviarGuardaLosMetodosYVaALaVerificacion', async () => {
    const bff = simularBff({ '/api/auth/login': () => exito(DESAFIO) });
    const { usuario } = pintar({ siguiente: '/historial' });

    await usuario.type(screen.getByLabelText('Correo'), '  Juan@Gmail.com ');
    await usuario.type(screen.getByLabelText('Contraseña'), 'Secreta#2026');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    await waitFor(() => expect(enrutador.push).toHaveBeenCalledWith('/ingresar/verificacion'));
    expect(bff.llamadasA('/api/auth/login')[0]?.cuerpo).toEqual({ correo: 'juan@gmail.com', password: 'Secreta#2026' });
    expect(JSON.parse(sessionStorage.getItem(CLAVE_VERIFICACION) ?? '{}')).toMatchObject({
      ...DESAFIO,
      siguiente: '/historial',
    });
  });

  it('conDispositivoRecordadoVaDirectoAlDestinoSinPasarPorLaVerificacion', async () => {
    simularBff({ '/api/auth/login': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar({ siguiente: '/historial' });

    await ingresar(usuario);

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/historial'));
    expect(enrutador.push).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(CLAVE_VERIFICACION)).toBeNull();
  });

  it('conSesionActivaMuestraElDialogoYAlConfirmarReemplazaYEntra', async () => {
    const bff = simularBff({
      '/api/auth/login': () => fallo(409, 'SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva: SESION_MOVIL }),
      '/api/auth/sesion/reemplazo': () => exito(ACCESO_CLIENTE),
    });
    const { usuario } = pintar();

    await ingresar(usuario);
    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('¿Cerrarla y entrar aquí?');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await usuario.click(within(dialogo).getByRole('button', { name: 'Cerrar la otra sesión y entrar' }));

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/catalogo'));
    expect(bff.llamadasA('/api/auth/sesion/reemplazo')).toHaveLength(1);
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('alCancelarElDialogoSeQuedaEnElIngreso', async () => {
    const bff = simularBff({
      '/api/auth/login': () => fallo(409, 'SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva: SESION_MOVIL }),
      '/api/auth/sesion/reemplazo': () => exito(ACCESO_CLIENTE),
    });
    const { usuario } = pintar();

    await ingresar(usuario);
    await usuario.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(bff.llamadasA('/api/auth/sesion/reemplazo')).toHaveLength(0);
    expect(enrutador.replace).not.toHaveBeenCalled();
    expect(enrutador.push).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Ingresar' })).toBeInTheDocument();
  });

  it('credencialesInvalidasMuestranElMensajeDelServidor', async () => {
    simularBff({ '/api/auth/login': () => fallo(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos') });
    const { usuario, redirigir } = pintar();

    await usuario.type(screen.getByLabelText('Correo'), 'juan@gmail.com');
    await usuario.type(screen.getByLabelText('Contraseña'), 'equivocada');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos');
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(redirigir).not.toHaveBeenCalled();
    expect(enrutador.push).not.toHaveBeenCalled();
  });

  it('losErroresPorCampoDelServidorVanEnSuCampo', async () => {
    simularBff({
      '/api/auth/login': () =>
        fallo(400, 'ERROR_VALIDACION', 'Revisa los datos', { errores: [{ campo: 'correo', mensaje: 'no es un correo válido' }] }),
    });
    const { usuario } = pintar();

    await usuario.type(screen.getByLabelText('Correo'), 'juan@gmail.com');
    await usuario.type(screen.getByLabelText('Contraseña'), 'x');
    await usuario.click(screen.getByRole('button', { name: 'Ingresar' }));

    expect(await screen.findByText('no es un correo válido')).toBeInTheDocument();
    expect(screen.getByLabelText('Correo')).toHaveAttribute('aria-invalid', 'true');
  });

  it('elBotonMuestraYOcultaLaContrasena', async () => {
    const { usuario } = pintar();
    const contrasena = screen.getByLabelText('Contraseña');
    expect(contrasena).toHaveAttribute('type', 'password');

    await usuario.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(contrasena).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('muestraElMotivoDelCierreDeSesion', () => {
    pintar({ motivo: 'SESION_REEMPLAZADA' });

    expect(screen.getByRole('status')).toHaveTextContent('Cerramos esta sesión porque entraste desde otro dispositivo.');
  });

  it('muestraQueLaCuentaQuedoLista', () => {
    pintar({ registroListo: true });

    expect(screen.getByRole('status')).toHaveTextContent('Tu cuenta quedó lista. Ingresa con tu correo y contraseña.');
  });

  it('enlazaAOlvideMiContrasena', () => {
    pintar();

    expect(screen.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toHaveAttribute('href', '/ingresar/recuperacion');
  });

  it('trasRestablecerLaContrasenaMuestraElAvisoDeExito', () => {
    pintar({ motivo: 'CONTRASENA_RESTABLECIDA' });

    expect(screen.getByRole('status')).toHaveTextContent('Listo, ya puedes entrar con tu nueva contraseña.');
  });
});
