import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CLAVE_SESION } from '@/compartido/http/clienteConsultas';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { CODIGOS, sesion } from '../../../../pruebas/sesion';
import { AppAutenticadora } from './AppAutenticadora';

const QR = 'data:image/png;base64,iVBORw0KGgo=';

type Rutas = Parameters<typeof simularBff>[0];

function simular(estado: { totpActivo: boolean }, rutas: Rutas = {}) {
  return simularBff({
    '/api/auth/sesion/consulta': () => exito(sesion({ totpActivo: estado.totpActivo })),
    '/api/auth/totp/enrolamiento': () => exito({ qr: QR, secreto: 'JBSW Y3DP EHPK 3PXP' }),
    '/api/auth/totp/activacion': () => exito({ codigos: CODIGOS }),
    '/api/auth/totp/desactivacion': () => exito({}),
    '/api/auth/recuperacion/regeneracion': () => exito({ codigos: CODIGOS }),
    ...rutas,
  });
}

function pintar() {
  const envoltorio = crearEnvoltorio();
  render(<AppAutenticadora />, { wrapper: envoltorio.Envoltorio });
  return { usuario: userEvent.setup(), cliente: envoltorio.cliente };
}

async function activarHastaElCodigo(usuario: ReturnType<typeof userEvent.setup>) {
  await usuario.click(await screen.findByRole('button', { name: 'Activar app autenticadora' }));
  await screen.findByRole('img', { name: 'Código QR para tu app autenticadora' });
}

async function escribirCodigo(usuario: ReturnType<typeof userEvent.setup>, codigo: string, dentro?: HTMLElement) {
  const ambito = dentro ? within(dentro) : screen;
  await usuario.type(ambito.getByLabelText('Código de 6 dígitos'), codigo);
}

describe('AppAutenticadora', () => {
  it('activarMuestraQrYSecretoYLuegoLosDiezCodigos', async () => {
    const bff = simular({ totpActivo: false });
    const { usuario } = pintar();

    await activarHastaElCodigo(usuario);

    expect(screen.getByRole('img', { name: 'Código QR para tu app autenticadora' })).toHaveAttribute('src', QR);
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Copiar clave' }));
    expect(await navigator.clipboard.readText()).toBe('JBSWY3DPEHPK3PXP');

    await escribirCodigo(usuario, '123456');
    await usuario.click(screen.getByRole('button', { name: 'Activar' }));

    const lista = await screen.findByRole('list', { name: 'Códigos de recuperación' });
    expect(within(lista).getAllByRole('listitem')).toHaveLength(10);
    expect(bff.llamadasA('/api/auth/totp/activacion')[0]?.cuerpo).toEqual({ codigo: '123456' });
  });

  it('losCodigosSiguenVisiblesAunqueLaSesionYaDigaQueEstaActiva', async () => {
    const estado = { totpActivo: false };
    simular(estado);
    const { usuario, cliente } = pintar();
    await activarHastaElCodigo(usuario);
    await escribirCodigo(usuario, '123456');
    await usuario.click(screen.getByRole('button', { name: 'Activar' }));
    await screen.findByRole('list', { name: 'Códigos de recuperación' });

    // El latido de la sesión ya trae totpActivo: true; los códigos no deben desaparecer antes de "Listo".
    estado.totpActivo = true;
    await act(() => cliente.invalidateQueries({ queryKey: CLAVE_SESION }));
    expect(screen.getByRole('list', { name: 'Códigos de recuperación' })).toBeInTheDocument();

    await usuario.click(screen.getByRole('checkbox', { name: 'Guardé mis códigos en un lugar seguro' }));
    await usuario.click(screen.getByRole('button', { name: 'Listo' }));

    expect(await screen.findByRole('button', { name: 'Desactivar app autenticadora' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Códigos de recuperación' })).not.toBeInTheDocument();
  });

  it('codigoTotpIncorrectoSeMarcaEnElCampo', async () => {
    simular(
      { totpActivo: false },
      {
        '/api/auth/totp/activacion': () =>
          fallo(422, 'CODIGO_INCORRECTO', 'El código no es correcto. Revisa tu app e inténtalo de nuevo.'),
      },
    );
    const { usuario } = pintar();
    await activarHastaElCodigo(usuario);

    await escribirCodigo(usuario, '000000');
    await usuario.click(screen.getByRole('button', { name: 'Activar' }));

    expect(await screen.findByText('El código no es correcto. Revisa tu app e inténtalo de nuevo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Código de 6 dígitos')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Código de 6 dígitos')).toHaveFocus();
    expect(screen.queryByRole('list', { name: 'Códigos de recuperación' })).not.toBeInTheDocument();
  });

  it('desactivarPideConfirmacionYCodigo', async () => {
    const bff = simular({ totpActivo: true });
    const { usuario } = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Desactivar app autenticadora' }));
    const dialogo = await screen.findByRole('dialog', { name: '¿Desactivar la app autenticadora?' });
    await usuario.click(within(dialogo).getByRole('button', { name: 'Desactivar' }));

    expect(await within(dialogo).findByText('Escribe el código.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/totp/desactivacion')).toHaveLength(0);

    await escribirCodigo(usuario, '654321', dialogo);
    await usuario.click(within(dialogo).getByRole('button', { name: 'Desactivar' }));

    expect(
      await screen.findByText('Desactivamos la app autenticadora. Te enviamos un aviso a tu correo.'),
    ).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/totp/desactivacion')[0]?.cuerpo).toEqual({ codigo: '654321' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('demasiadosIntentosMuestraElAviso', async () => {
    simular(
      { totpActivo: true },
      {
        '/api/auth/totp/desactivacion': () =>
          fallo(429, 'DEMASIADOS_INTENTOS', 'Hiciste demasiados intentos. Espera unos minutos.'),
      },
    );
    const { usuario } = pintar();
    await usuario.click(await screen.findByRole('button', { name: 'Desactivar app autenticadora' }));
    const dialogo = await screen.findByRole('dialog', { name: '¿Desactivar la app autenticadora?' });

    await escribirCodigo(usuario, '111111', dialogo);
    await usuario.click(within(dialogo).getByRole('button', { name: 'Desactivar' }));

    expect(await within(dialogo).findByRole('alert')).toHaveTextContent('Hiciste demasiados intentos. Espera unos minutos.');
    expect(within(dialogo).getByLabelText('Código de 6 dígitos')).not.toHaveAttribute('aria-invalid');
  });

  it('generarCodigosNuevosPideElCodigoYLosMuestra', async () => {
    const bff = simular({ totpActivo: true });
    const { usuario } = pintar();

    await usuario.click(await screen.findByRole('button', { name: 'Generar códigos nuevos' }));
    const dialogo = await screen.findByRole('dialog', { name: '¿Generar códigos nuevos?' });
    await escribirCodigo(usuario, '222333', dialogo);
    await usuario.click(within(dialogo).getByRole('button', { name: 'Generar' }));

    expect(await screen.findByRole('list', { name: 'Códigos de recuperación' })).toBeInTheDocument();
    expect(bff.llamadasA('/api/auth/recuperacion/regeneracion')[0]?.cuerpo).toEqual({ codigo: '222333' });
  });

  it('cadaAvisoNuevoRecibeElFoco', async () => {
    // Tras regenerar queda un aviso; al desactivar cambia el texto y el foco debe ir otra vez al aviso, no al <body>.
    simular({ totpActivo: true });
    const { usuario } = pintar();
    await usuario.click(await screen.findByRole('button', { name: 'Generar códigos nuevos' }));
    await escribirCodigo(usuario, '222333', screen.getByRole('dialog'));
    await usuario.click(screen.getByRole('button', { name: 'Generar' }));
    await usuario.click(await screen.findByRole('checkbox', { name: 'Guardé mis códigos en un lugar seguro' }));
    await usuario.click(screen.getByRole('button', { name: 'Listo' }));
    expect(await screen.findByText('Tus códigos anteriores ya no sirven. Usa los nuevos.')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Desactivar app autenticadora' }));
    await escribirCodigo(usuario, '654321', screen.getByRole('dialog'));
    await usuario.click(screen.getByRole('button', { name: 'Desactivar' }));

    const aviso = await screen.findByText('Desactivamos la app autenticadora. Te enviamos un aviso a tu correo.');
    expect(aviso.closest('[role="status"]')).toHaveFocus();
  });
});
