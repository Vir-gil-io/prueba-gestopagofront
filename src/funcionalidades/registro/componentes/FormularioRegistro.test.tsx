import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { FormularioRegistro } from './FormularioRegistro';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

const PAISES = [
  { codigo: 'MX', nombre: 'México' },
  { codigo: 'PE', nombre: 'Perú' },
];
const ESTADOS = [
  { clave: '09', nombre: 'Ciudad de México', codigoCurp: 'DF' },
  { clave: '15', nombre: 'México', codigoCurp: 'MC' },
  { clave: '30', nombre: 'Veracruz de Ignacio de la Llave', codigoCurp: 'VZ' },
];
const CP_ROMA = {
  codigoPostal: '06700',
  estado: 'Ciudad de México',
  municipio: 'Cuauhtémoc',
  ciudad: 'Ciudad de México',
  asentamientos: [
    { nombre: 'Roma Norte', tipo: 'Colonia' },
    { nombre: 'Roma Sur', tipo: 'Colonia' },
  ],
};

type Usuario = ReturnType<typeof userEvent.setup>;
type Bff = ReturnType<typeof simularBff>;

function simular(rutasExtra: Parameters<typeof simularBff>[0] = {}): Bff {
  return simularBff({
    '/api/catalogos/paises/consulta': () => exito(PAISES),
    '/api/catalogos/estados/consulta': () => exito(ESTADOS),
    '/api/catalogos/codigos-postales/consulta': (cuerpo) =>
      cuerpo?.codigoPostal === '06700'
        ? exito(CP_ROMA)
        : fallo(404, 'CODIGO_POSTAL_NO_ENCONTRADO', 'No se encontró el código postal'),
    '/api/clientes': () => exito({ listo: true }, 201),
    ...rutasExtra,
  });
}

function pintar() {
  const { Envoltorio } = crearEnvoltorio();
  render(<FormularioRegistro />, { wrapper: Envoltorio });
  return userEvent.setup();
}

/** El control con esa etiqueta; la sección del paso también se nombra con su título ("Contraseña"). */
function control(etiqueta: string | RegExp): HTMLElement {
  return screen.getByLabelText(etiqueta, { selector: 'input, select, textarea' });
}

async function escribir(usuario: Usuario, etiqueta: string | RegExp, texto: string) {
  const campo = control(etiqueta);
  await usuario.clear(campo);
  await usuario.click(campo);
  await usuario.paste(texto);
}

async function siguiente(usuario: Usuario, titulo: string) {
  await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
  expect(await screen.findByRole('heading', { level: 2, name: titulo })).toBeInTheDocument();
}

async function llenarIdentidad(usuario: Usuario) {
  await escribir(usuario, 'Nombre', 'Juan');
  await escribir(usuario, 'Apellido paterno', 'Pérez');
  await escribir(usuario, 'Apellido materno', 'López');
  fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '1990-05-15' } });
  await usuario.click(screen.getByRole('radio', { name: 'Hombre' }));
  await escribir(usuario, /^CURP/, 'PELJ900515HDFRPN07');
  await escribir(usuario, /^RFC/, 'PELJ900515AB1');
  await usuario.selectOptions(screen.getByLabelText('Estado civil'), 'SOLTERO');
}

async function llenarContacto(usuario: Usuario) {
  await escribir(usuario, 'Correo', 'juan.perez@correo.com');
  await escribir(usuario, 'Teléfono celular', '5512345678');
}

async function llenarDomicilio(usuario: Usuario) {
  await escribir(usuario, 'Código postal', '06700');
  await waitFor(() => expect(screen.getByLabelText('Municipio o alcaldía')).toHaveValue('Cuauhtémoc'));
  await usuario.selectOptions(screen.getByLabelText('Colonia'), 'Roma Norte');
  await escribir(usuario, 'Calle', 'Av. Insurgentes Sur');
  await escribir(usuario, 'Número exterior', '1234');
}

async function llenarTrabajo(usuario: Usuario) {
  await escribir(usuario, 'Ocupación', 'Ingeniero');
  await escribir(usuario, 'Empresa', 'Empresa S.A. de C.V.');
  await escribir(usuario, /^Ingreso mensual/, '25000.50');
}

async function llegarAContrasena(usuario: Usuario) {
  await llenarIdentidad(usuario);
  await siguiente(usuario, 'Contacto');
  await llenarContacto(usuario);
  await siguiente(usuario, 'Domicilio');
  await llenarDomicilio(usuario);
  await siguiente(usuario, 'Trabajo');
  await llenarTrabajo(usuario);
  await siguiente(usuario, 'Contraseña');
}

async function enviar(usuario: Usuario) {
  await escribir(usuario, /^Contraseña$/, 'Secreta#2026');
  await escribir(usuario, 'Confirma tu contraseña', 'Secreta#2026');
  await usuario.click(screen.getByRole('button', { name: 'Crear mi cuenta' }));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T12:00:00-06:00'));
  vi.clearAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('FormularioRegistro', () => {
  it('noAvanzaConDatosInvalidos', async () => {
    simular();
    const usuario = pintar();
    expect(screen.getByText('Paso 1 de 5')).toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(await screen.findByText('Escribe tu nombre.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Identidad' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveFocus();
  });

  it('elFocoVaAlPrimerErrorEnElOrdenDeLaPantalla', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    // La CURP se registra en un subcomponente, después del estado civil; en pantalla va antes.
    await usuario.clear(control(/^CURP/));
    await usuario.selectOptions(control('Estado civil'), '');

    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));

    await waitFor(() => expect(control(/^CURP/)).toHaveFocus());
  });

  it('avanzaYConservaLosDatosAlRegresar', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);

    await siguiente(usuario, 'Contacto');
    expect(screen.getByText('Paso 2 de 5')).toBeInTheDocument();
    await usuario.click(screen.getByRole('button', { name: 'Anterior' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Identidad' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveValue('Juan');
    expect(screen.getByLabelText(/^CURP/)).toHaveValue('PELJ900515HDFRPN07');
  });

  it('curpEnMinusculasSeConvierteAMayusculas', async () => {
    simular();
    const usuario = pintar();

    await usuario.type(screen.getByLabelText(/^CURP/), 'pelj');

    expect(screen.getByLabelText(/^CURP/)).toHaveValue('PELJ');
    expect(screen.getByText('4/18')).toBeInTheDocument();
  });

  it('curpCompletaIndicaSiCoincideConLaFecha', async () => {
    simular();
    const usuario = pintar();
    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '1990-05-16' } });

    await escribir(usuario, /^CURP/, 'PELJ900515HDFRPN07');

    expect(await screen.findByText('La CURP indica otra fecha de nacimiento (15/05/1990).')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '1990-05-15' } });
    expect(await screen.findByText('La fecha de la CURP coincide con tu fecha de nacimiento.')).toBeInTheDocument();
  });

  it('corregirLaFechaQuitaLosErroresDeCurpYRfc', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '1990-05-16' } });
    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('La CURP indica otra fecha de nacimiento (15/05/1990).')).toBeInTheDocument();
    expect(screen.getByText('El RFC indica otra fecha de nacimiento (15/05/90).')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Fecha de nacimiento'), { target: { value: '1990-05-15' } });

    await waitFor(() => expect(control(/^CURP/)).not.toHaveAttribute('aria-invalid'));
    expect(control(/^RFC/)).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('La fecha de la CURP coincide con tu fecha de nacimiento.')).toBeInTheDocument();
  });

  it('cambiarElSexoVuelveARevisarLaCurp', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await usuario.click(screen.getByRole('radio', { name: 'Mujer' }));
    await usuario.click(screen.getByRole('button', { name: 'Siguiente' }));
    expect(await screen.findByText('La CURP indica el sexo «Hombre». Revisa la CURP o el sexo que elegiste.')).toBeInTheDocument();

    await usuario.click(screen.getByRole('radio', { name: 'Hombre' }));

    await waitFor(() => expect(control(/^CURP/)).not.toHaveAttribute('aria-invalid'));
  });

  it('telefonoSeMuestraAgrupado', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await siguiente(usuario, 'Contacto');

    await usuario.type(screen.getByLabelText('Teléfono celular'), '5512345678');

    expect(screen.getByLabelText('Teléfono celular')).toHaveValue('551 234 5678');
  });

  it('codigoPostalLlenaEstadoMunicipioYColonias', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await siguiente(usuario, 'Contacto');
    await llenarContacto(usuario);
    await siguiente(usuario, 'Domicilio');

    await escribir(usuario, 'Código postal', '06700');

    await waitFor(() => expect(screen.getByLabelText('Municipio o alcaldía')).toHaveValue('Cuauhtémoc'));
    expect(screen.getByLabelText('Estado')).toHaveValue('Ciudad de México');
    const colonias = within(screen.getByLabelText('Colonia')).getAllByRole('option').map((opcion) => opcion.textContent);
    expect(colonias).toEqual(expect.arrayContaining(['Roma Norte', 'Roma Sur', 'Otra']));
  });

  it('coloniaOtraPermiteEscribirla', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await siguiente(usuario, 'Contacto');
    await llenarContacto(usuario);
    await siguiente(usuario, 'Domicilio');
    await escribir(usuario, 'Código postal', '06700');
    await waitFor(() => expect(screen.getByLabelText('Colonia')).toBeInTheDocument());

    await usuario.selectOptions(screen.getByLabelText('Colonia'), 'Otra');

    const otra = screen.getByLabelText('Escribe tu colonia');
    await usuario.type(otra, 'Hipódromo');
    expect(otra).toHaveValue('Hipódromo');
  });

  it('codigoPostalInexistenteHabilitaCapturaManual', async () => {
    simular();
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await siguiente(usuario, 'Contacto');
    await llenarContacto(usuario);
    await siguiente(usuario, 'Domicilio');

    await escribir(usuario, 'Código postal', '99999');

    expect(
      await screen.findByText('No encontramos este código postal. Revísalo o captura los datos a mano.'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Colonia').tagName).toBe('INPUT');
  });

  it('catalogoDeCodigosPostalesNoDisponible', async () => {
    simular({
      '/api/catalogos/codigos-postales/consulta': () => fallo(503, 'SERVICIO_NO_DISPONIBLE', 'No disponible'),
    });
    const usuario = pintar();
    await llenarIdentidad(usuario);
    await siguiente(usuario, 'Contacto');
    await llenarContacto(usuario);
    await siguiente(usuario, 'Domicilio');

    await escribir(usuario, 'Código postal', '06700');

    expect(
      await screen.findByText('El catálogo de códigos postales no está disponible; captura los datos a mano.'),
    ).toBeInTheDocument();
  });

  it('listaDeRequisitosSeActualizaAlEscribir', async () => {
    simular();
    const usuario = pintar();
    await llegarAContrasena(usuario);

    await usuario.type(control(/^Contraseña$/), 'Abc');

    expect(screen.getByText(/^Una letra mayúscula/)).toHaveTextContent('cumplido');
    expect(screen.getByText(/^Al menos 8 caracteres/)).toHaveTextContent('pendiente');
  });

  it('registroExitosoVaAIngresarConAviso', async () => {
    const bff = simular();
    const usuario = pintar();
    await llegarAContrasena(usuario);

    await enviar(usuario);

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/ingresar?registro=ok'));
    const cuerpo = bff.llamadasA('/api/clientes')[0]?.cuerpo;
    expect(cuerpo).not.toHaveProperty('confirmacion');
    expect(cuerpo).toMatchObject({
      datosPersonales: { nombre: 'Juan', curp: 'PELJ900515HDFRPN07', nacionalidad: 'México', segundoNombre: null },
      contacto: { telefonoMovil: '5512345678', telefonoAlternativo: null },
      domicilio: { codigoPostal: '06700', colonia: 'Roma Norte', estado: 'Ciudad de México', pais: 'México' },
      informacionLaboral: { ingresoMensual: 25000.5 },
    });
  });

  it('erroresDelServidorVanASuCampoYPaso', async () => {
    simular({
      '/api/clientes': () =>
        fallo(400, 'ERROR_VALIDACION', 'Revisa los datos', {
          errores: [{ campo: 'datosPersonales.curp', mensaje: 'no coincide con la fecha de nacimiento' }],
        }),
    });
    const usuario = pintar();
    await llegarAContrasena(usuario);

    await enviar(usuario);

    expect(await screen.findByRole('heading', { level: 2, name: 'Identidad' })).toBeInTheDocument();
    expect(screen.getByText('No coincide con la fecha de nacimiento.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText(/^CURP/)).toHaveFocus());
  });

  it('errorGeneralSeMuestraArribaConFoco', async () => {
    simular({
      '/api/clientes': () => fallo(409, 'CORREO_DUPLICADO', 'Ya existe una cuenta con este correo'),
    });
    const usuario = pintar();
    await llegarAContrasena(usuario);

    await enviar(usuario);

    const aviso = await screen.findByRole('alert');
    expect(aviso).toHaveTextContent('Ya existe una cuenta con este correo');
    expect(aviso).toHaveFocus();
  });
});
