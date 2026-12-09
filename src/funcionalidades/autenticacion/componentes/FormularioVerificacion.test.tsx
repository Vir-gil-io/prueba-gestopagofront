import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { CLAVE_VERIFICACION } from '../estadoVerificacion';
import { FormularioVerificacion } from './FormularioVerificacion';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

// Mediodía del 5 de diciembre en la Ciudad de México.
const AHORA = new Date('2026-12-05T18:00:00Z');
const ACCESO_CLIENTE = { rol: 'CLIENTE', nombre: 'Juan Perez', destino: '/catalogo' };
const CASILLA = 'No pedir el código en este dispositivo hasta la medianoche';
const SESION_MOVIL = {
  plataforma: 'MOVIL',
  dispositivo: 'App Android (Pixel 7)',
  inicio: '2026-12-05T16:42:00Z',
  ultimoUso: '2026-12-05T17:50:00Z',
  expiraMaximo: '2026-12-06T00:42:00Z',
};

function guardarDesafio(metodos: string[], siguiente: string | null = null) {
  sessionStorage.setItem(
    CLAVE_VERIFICACION,
    JSON.stringify({ metodos, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com', siguiente }),
  );
}

function pintar() {
  const { Envoltorio, redirigir } = crearEnvoltorio();
  const vista = render(<FormularioVerificacion />, { wrapper: Envoltorio });
  return { redirigir, usuario: userEvent.setup({ advanceTimers: vi.advanceTimersByTime }), desmontar: vista.unmount };
}

async function escribirYVerificar(usuario: ReturnType<typeof userEvent.setup>, codigo: string) {
  await usuario.type(await screen.findByRole('textbox', { name: /código/i }), codigo);
  await usuario.click(screen.getByRole('button', { name: 'Verificar' }));
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  vi.setSystemTime(AHORA);
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('FormularioVerificacion', () => {
  it('sinDesafioVuelveAIngresar', async () => {
    pintar();

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/ingresar'));
  });

  it('soloOfreceLosMetodosDisponibles', async () => {
    guardarDesafio(['CORREO', 'RECUPERACION']);
    simularBff({ '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }) });
    pintar();

    const pestanas = await screen.findAllByRole('tab');
    expect(pestanas.map((pestana) => pestana.textContent)).toEqual(['Código por correo', 'Código de recuperación']);
    expect(screen.getByRole('tab', { name: 'Código por correo' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('tab', { name: 'App autenticadora' })).not.toBeInTheDocument();
  });

  it('conCorreoEnviaElCodigoYMuestraElContador', async () => {
    guardarDesafio(['CORREO']);
    const bff = simularBff({
      '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }),
    });
    pintar();

    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Enviamos un código a j•••@gmail.com. Vence en 5 minutos.'),
    );
    expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(1);
    const reenviar = screen.getByRole('button', { name: /Reenviar código en 1:00/ });
    expect(reenviar).toBeDisabled();
    const campo = screen.getByRole('textbox', { name: /código/i });
    expect(campo).toHaveAttribute('inputmode', 'numeric');
    expect(campo).toHaveAttribute('autocomplete', 'one-time-code');
    expect(campo).toHaveAttribute('maxlength', '6');
  });

  it('recargarLaPaginaNoReenviaElCodigoQueSigueVigente', async () => {
    // En el teléfono, ir a la app de correo puede descartar la pestaña: al volver, la página se recarga.
    guardarDesafio(['CORREO']);
    const bff = simularBff({
      '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }),
    });
    const { desmontar } = pintar();
    await screen.findByRole('button', { name: /Reenviar código en 1:00/ });
    desmontar();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20_000);
    });

    pintar();

    expect(await screen.findByRole('button', { name: /Reenviar código en 0:40/ })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Enviamos un código a j•••@gmail.com. Vence en 5 minutos.');
    expect(screen.queryByText(/otro inicio de sesión/)).not.toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(1);
  });

  it('siElCodigoGuardadoYaVencioAlVolverEnviaOtro', async () => {
    guardarDesafio(['CORREO']);
    const bff = simularBff({
      '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }),
    });
    const { desmontar } = pintar();
    await screen.findByRole('button', { name: /Reenviar código en 1:00/ });
    desmontar();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(301_000);
    });

    pintar();

    await waitFor(() => expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(2));
  });

  it('unIngresoNuevoNoUsaElEnvioDelAnterior', async () => {
    guardarDesafio(['CORREO']);
    const bff = simularBff({
      '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }),
    });
    const { desmontar } = pintar();
    await screen.findByRole('button', { name: /Reenviar código en 1:00/ });
    desmontar();

    // /ingresar guarda una verificación nueva al volver a escribir la contraseña.
    guardarDesafio(['CORREO']);
    pintar();

    await waitFor(() => expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(2));
  });

  it('reenviarSeHabilitaAlTerminarElContador', async () => {
    guardarDesafio(['CORREO']);
    const bff = simularBff({
      '/api/auth/codigo-correo': () => exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' }),
    });
    const { usuario } = pintar();
    await screen.findByRole('button', { name: /Reenviar código en/ });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(61_000);
    });
    const reenviar = screen.getByRole('button', { name: 'Reenviar código' });
    expect(reenviar).toBeEnabled();
    await usuario.click(reenviar);

    await waitFor(() => expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(2));
    expect(await screen.findByRole('button', { name: /Reenviar código en 1:00/ })).toBeDisabled();
  });

  it('esperaDelServidorAlReenviarReiniciaElContador', async () => {
    guardarDesafio(['CORREO']);
    let llamadas = 0;
    simularBff({
      '/api/auth/codigo-correo': () => {
        llamadas += 1;
        return llamadas === 1
          ? exito({ reenviarEnSegundos: 1, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' })
          : fallo(429, 'ESPERA_REENVIO', 'Espera 42 segundos para pedir otro código', {}, { 'Retry-After': '42' });
      },
    });
    const { usuario } = pintar();
    await screen.findByRole('button', { name: /Reenviar código en/ });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });

    await usuario.click(screen.getByRole('button', { name: 'Reenviar código' }));

    expect(await screen.findByRole('button', { name: /Reenviar código en 0:42/ })).toBeDisabled();
    // Ya hay un código de este ingreso: el aviso de la espera es el del servidor.
    expect(screen.getByText('Espera 42 segundos para pedir otro código')).toBeInTheDocument();
  });

  it('siElPrimerEnvioTopaConLaEsperaExplicaQueAunNoHayCodigo', async () => {
    guardarDesafio(['CORREO']);
    simularBff({
      '/api/auth/codigo-correo': () =>
        fallo(429, 'ESPERA_REENVIO', 'Espera 42 segundos para pedir otro código', {}, { 'Retry-After': '42' }),
    });
    pintar();

    expect(await screen.findByRole('button', { name: /^Enviar código en 0:42/ })).toBeDisabled();
    expect(
      screen.getByText(
        'Hace un momento enviamos un código para otro inicio de sesión. Te enviaremos el de este en cuanto termine la espera.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/pedir otro código/)).not.toBeInTheDocument();
  });

  it('alTerminarLaEsperaDelPrimerEnvioLoEnviaSolo', async () => {
    guardarDesafio(['CORREO']);
    let llamadas = 0;
    const bff = simularBff({
      '/api/auth/codigo-correo': () => {
        llamadas += 1;
        return llamadas === 1
          ? fallo(429, 'ESPERA_REENVIO', 'Espera 42 segundos para pedir otro código', {}, { 'Retry-After': '42' })
          : exito({ reenviarEnSegundos: 60, expiraEn: 300, correoEnmascarado: 'j•••@gmail.com' });
      },
    });
    pintar();
    await screen.findByRole('button', { name: /^Enviar código en/ });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(43_000);
    });

    await waitFor(() => expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(2));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Enviamos un código a j•••@gmail.com. Vence en 5 minutos.'),
    );
    expect(screen.queryByText(/otro inicio de sesión/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reenviar código en 1:00/ })).toBeDisabled();
  });

  it('codigoIncorrectoMuestraLosIntentosRestantes', async () => {
    guardarDesafio(['TOTP', 'CORREO']);
    const bff = simularBff({
      '/api/auth/segundo-factor': () => fallo(401, 'CODIGO_INVALIDO', 'El código no es correcto. Te quedan 4 intentos'),
    });
    const { usuario, redirigir } = pintar();
    expect(await screen.findByRole('tab', { name: 'App autenticadora' })).toHaveAttribute('aria-selected', 'true');

    await escribirYVerificar(usuario, '123456');

    expect(await screen.findByText('El código no es correcto. Te quedan 4 intentos')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /código/i })).toHaveAttribute('aria-invalid', 'true');
    expect(bff.llamadasA('/api/auth/segundo-factor')[0]?.cuerpo).toEqual({ metodo: 'TOTP', codigo: '123456', recordarDispositivo: true });
    expect(bff.llamadasA('/api/auth/codigo-correo')).toHaveLength(0);
    expect(redirigir).not.toHaveBeenCalled();
  });

  it('verificaYVaAlDestinoSiguiente', async () => {
    guardarDesafio(['TOTP'], '/historial');
    simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    await escribirYVerificar(usuario, '654321');

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/historial'));
    expect(sessionStorage.getItem(CLAVE_VERIFICACION)).toBeNull();
  });

  it('laCasillaApareceMarcadaYSeEnviaRecordarDispositivoVerdadero', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    expect(await screen.findByRole('checkbox', { name: CASILLA })).toBeChecked();
    await escribirYVerificar(usuario, '654321');

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/catalogo'));
    expect(bff.llamadasA('/api/auth/segundo-factor')[0]?.cuerpo).toEqual({
      metodo: 'TOTP',
      codigo: '654321',
      recordarDispositivo: true,
    });
  });

  it('alDesmarcarlaSeEnviaRecordarDispositivoFalso', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    await usuario.click(await screen.findByRole('checkbox', { name: CASILLA }));
    await escribirYVerificar(usuario, '654321');

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/catalogo'));
    expect(bff.llamadasA('/api/auth/segundo-factor')[0]?.cuerpo).toMatchObject({ recordarDispositivo: false });
  });

  // Visto en el navegador: el error al salir del código vacío aparecía entre el mousedown y el mouseup del clic en
  // la casilla, la empujaba hacia abajo y el clic se perdía. El código vacío solo se marca al verificar.
  it('salirDelCodigoVacioNoMarcaErrorYLaCasillaSeDesmarcaAlPrimerClic', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    await usuario.click(await screen.findByRole('textbox', { name: /código/i }));
    await usuario.click(screen.getByRole('checkbox', { name: CASILLA }));

    expect(screen.queryByText('Escribe el código.')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: CASILLA })).not.toBeChecked();
    await usuario.click(screen.getByRole('button', { name: 'Verificar' }));
    expect(await screen.findByText('Escribe el código.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/segundo-factor')).toHaveLength(0);
  });

  it('desafioBloqueadoRegresaAIngresar', async () => {
    guardarDesafio(['TOTP']);
    simularBff({
      '/api/auth/segundo-factor': () =>
        fallo(429, 'DESAFIO_BLOQUEADO', 'Demasiados códigos incorrectos. Inicia sesión de nuevo para recibir otro'),
    });
    const { usuario } = pintar();

    await escribirYVerificar(usuario, '111111');

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/ingresar?motivo=VERIFICACION_VENCIDA'));
    expect(sessionStorage.getItem(CLAVE_VERIFICACION)).toBeNull();
  });

  it('demasiadosIntentosMuestraUnAviso', async () => {
    guardarDesafio(['TOTP']);
    simularBff({
      '/api/auth/segundo-factor': () =>
        fallo(429, 'DEMASIADOS_INTENTOS', 'Demasiados intentos fallidos. Intente de nuevo más tarde', {}, { 'Retry-After': '900' }),
    });
    const { usuario } = pintar();

    await escribirYVerificar(usuario, '111111');

    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos fallidos. Intente de nuevo más tarde');
  });

  it('sesionActivaMuestraElDialogoConPlataformaYHora', async () => {
    guardarDesafio(['TOTP']);
    simularBff({
      '/api/auth/segundo-factor': () =>
        fallo(409, 'SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva: SESION_MOVIL }),
    });
    const { usuario } = pintar();

    await escribirYVerificar(usuario, '222222');

    const dialogo = await screen.findByRole('dialog');
    expect(dialogo).toHaveTextContent('Tienes una sesión abierta en la app móvil desde las 10:42 (App Android (Pixel 7)).');
    expect(dialogo).toHaveTextContent('¿Cerrarla y entrar aquí?');
  });

  it('confirmarElReemplazoEntraYVaAlCatalogo', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({
      '/api/auth/segundo-factor': () => fallo(409, 'SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva: SESION_MOVIL }),
      '/api/auth/sesion/reemplazo': () => exito(ACCESO_CLIENTE),
    });
    const { usuario } = pintar();
    await escribirYVerificar(usuario, '222222');
    const dialogo = await screen.findByRole('dialog');

    await usuario.click(within(dialogo).getByRole('button', { name: 'Cerrar la otra sesión y entrar' }));

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/catalogo'));
    expect(bff.llamadasA('/api/auth/sesion/reemplazo')).toHaveLength(1);
  });

  it('cancelarNoCierraLaOtraSesion', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({
      '/api/auth/segundo-factor': () => fallo(409, 'SESION_ACTIVA', 'Ya tienes una sesión activa', { sesionActiva: SESION_MOVIL }),
      '/api/auth/sesion/reemplazo': () => exito(ACCESO_CLIENTE),
    });
    const { usuario } = pintar();
    await escribirYVerificar(usuario, '222222');
    const dialogo = await screen.findByRole('dialog');

    await usuario.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/ingresar'));
    expect(bff.llamadasA('/api/auth/sesion/reemplazo')).toHaveLength(0);
    expect(sessionStorage.getItem(CLAVE_VERIFICACION)).toBeNull();
  });

  it('codigoDeRecuperacionAceptaGuiones', async () => {
    guardarDesafio(['TOTP', 'RECUPERACION']);
    const bff = simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    await usuario.click(await screen.findByRole('tab', { name: 'Código de recuperación' }));
    const campo = screen.getByRole('textbox', { name: /código de recuperación/i });
    expect(campo).toHaveAttribute('maxlength', '14');
    await usuario.type(campo, 'abcde-23456');
    await usuario.click(screen.getByRole('button', { name: 'Verificar' }));

    await waitFor(() => expect(bff.llamadasA('/api/auth/segundo-factor')).toHaveLength(1));
    expect(bff.llamadasA('/api/auth/segundo-factor')[0]?.cuerpo).toEqual({
      metodo: 'RECUPERACION',
      codigo: 'ABCDE-23456',
      recordarDispositivo: true,
    });
  });

  it('unCodigoIncompletoSeMarcaSinLlamarAlServidor', async () => {
    guardarDesafio(['TOTP']);
    const bff = simularBff({ '/api/auth/segundo-factor': () => exito(ACCESO_CLIENTE) });
    const { usuario } = pintar();

    await escribirYVerificar(usuario, '12a3');

    expect(await screen.findByText('El código tiene 6 dígitos.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/segundo-factor')).toHaveLength(0);
  });
});
