import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSolicitudRegistro, esquemaRegistro, type ValoresRegistro } from './registro';

/** Registro coherente: la CURP y el RFC corresponden a un hombre nacido el 15 de mayo de 1990. */
function valido(): ValoresRegistro {
  return {
    datosPersonales: {
      nombre: 'Juan',
      segundoNombre: '',
      apellidoPaterno: 'Pérez',
      apellidoMaterno: 'López',
      fechaNacimiento: '1990-05-15',
      curp: 'PELJ900515HDFRPN07',
      rfc: 'PELJ900515AB1',
      sexo: 'H',
      nacionalidad: 'México',
      estadoCivil: 'SOLTERO',
    },
    contacto: { correo: 'juan.perez@correo.com', telefonoMovil: '5512345678', telefonoAlternativo: '' },
    domicilio: {
      calle: 'Av. Insurgentes Sur',
      numeroExterior: '1234',
      numeroInterior: '',
      colonia: 'Roma Norte',
      municipio: 'Cuauhtémoc',
      estado: 'Ciudad de México',
      codigoPostal: '06700',
      pais: 'México',
    },
    informacionLaboral: { ocupacion: 'Ingeniero', empresa: 'Empresa S.A. de C.V.', ingresoMensual: '25000.50' },
    password: 'Secreta#2026',
    confirmacion: 'Secreta#2026',
  };
}

type Cambio = (valores: ValoresRegistro) => void;

function rutasConError(cambio: Cambio): string[] {
  const valores = valido();
  cambio(valores);
  const resultado = esquemaRegistro.safeParse(valores);
  return resultado.success ? [] : resultado.error.issues.map((issue) => issue.path.join('.'));
}

function esperarError(ruta: string, cambio: Cambio) {
  expect(rutasConError(cambio)).toContain(ruta);
}

function esperarValido(cambio: Cambio) {
  expect(rutasConError(cambio)).toEqual([]);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-01T12:00:00-06:00'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('esquemaRegistro', () => {
  it('unRegistroCompletoYCorrectoNoTieneErrores', () => {
    esperarValido(() => {});
  });

  it('camposObligatoriosVacios', () => {
    const rutas = rutasConError((v) => {
      v.datosPersonales.nombre = '';
      v.contacto.correo = '';
      v.domicilio.calle = '';
      v.informacionLaboral.empresa = '';
    });
    expect(rutas).toEqual(
      expect.arrayContaining(['datosPersonales.nombre', 'contacto.correo', 'domicilio.calle', 'informacionLaboral.empresa']),
    );
  });

  it.each(['J', 'Juan2', 'Juan_Carlos', 'María-José', 'a'.repeat(51)])('nombresInvalidos: %s', (nombre) => {
    esperarError('datosPersonales.nombre', (v) => {
      v.datosPersonales.nombre = nombre;
    });
    esperarError('datosPersonales.segundoNombre', (v) => {
      v.datosPersonales.segundoNombre = nombre;
    });
    esperarError('datosPersonales.apellidoMaterno', (v) => {
      v.datosPersonales.apellidoMaterno = nombre;
    });
  });

  it.each(['Jo', 'José María', 'Ñoño', 'Müller', '  Juan  '])('nombresValidos: %s', (nombre) => {
    esperarValido((v) => {
      v.datosPersonales.nombre = nombre;
      v.datosPersonales.segundoNombre = nombre;
    });
  });

  it.each([
    'PELJ900515HDFRPN0',
    'PELJ900515HDFRPN099',
    'PELJ901315HDFRPN09',
    'PELJ900515ZDFRPN09',
    'PELJ900515HXXRPN09',
    '1ELJ900515HDFRPN09',
  ])('curpInvalida: %s', (curp) => {
    esperarError('datosPersonales.curp', (v) => {
      v.datosPersonales.curp = curp;
    });
  });

  it('curpConDigitoVerificadorIncorrecto', () => {
    esperarError('datosPersonales.curp', (v) => {
      v.datosPersonales.curp = 'PELJ900515HDFRPN08';
    });
  });

  it('curpDeNacidoEnElExtranjeroEnMinusculasEsValida', () => {
    esperarValido((v) => {
      v.datosPersonales.curp = 'pelj900515hnerpn03';
    });
  });

  it('curpQueNoCoincideConLaFechaOElSexo', () => {
    esperarError('datosPersonales.curp', (v) => {
      v.datosPersonales.fechaNacimiento = '1990-05-16';
      v.datosPersonales.rfc = 'PELJ900516AB1';
    });
    esperarError('datosPersonales.curp', (v) => {
      v.datosPersonales.sexo = 'M';
    });
  });

  it.each(['PEL900515AB1', 'PELJ900515AB1'])('rfcValidos: %s', (rfc) => {
    esperarValido((v) => {
      v.datosPersonales.rfc = rfc;
    });
  });

  it.each(['PELJ900515AB', 'PELJ900515AB12', 'PELJ901515AB1', 'PE1J900515AB1'])('rfcInvalidos: %s', (rfc) => {
    esperarError('datosPersonales.rfc', (v) => {
      v.datosPersonales.rfc = rfc;
    });
  });

  it('rfcQueNoCoincideConLaFecha', () => {
    esperarError('datosPersonales.rfc', (v) => {
      v.datosPersonales.rfc = 'PELJ900516AB1';
    });
  });

  it.each(['2027-01-01', '2008-12-02', '1905-11-30', ''])('fechaDeNacimientoInvalida: %s', (fecha) => {
    esperarError('datosPersonales.fechaNacimiento', (v) => {
      v.datosPersonales.fechaNacimiento = fecha;
    });
  });

  it.each(['2008-12-01', '1906-12-01'])('fechaDeNacimientoValida: %s', (fecha) => {
    // La CURP y el RFC del ejemplo son de 1990: se comprueba solo la edad.
    const rutas = rutasConError((v) => {
      v.datosPersonales.fechaNacimiento = fecha;
    });
    expect(rutas).not.toContain('datosPersonales.fechaNacimiento');
  });

  it('correo', () => {
    esperarError('contacto.correo', (v) => {
      v.contacto.correo = `${'a'.repeat(65)}@correo.com`;
    });
    esperarValido((v) => {
      v.contacto.correo = `${'a'.repeat(64)}@correo.com`;
    });
    for (const correo of ['sin-arroba.com', 'usuario@localhost', 'a b@correo.com', `${'a'.repeat(94)}@correo.com`]) {
      esperarError('contacto.correo', (v) => {
        v.contacto.correo = correo;
      });
    }
  });

  it.each(['551234567', '55123456789', '55-1234-567', '+525512345'])('telefonosDeDiezDigitos: %s', (telefono) => {
    esperarError('contacto.telefonoMovil', (v) => {
      v.contacto.telefonoMovil = telefono;
    });
    esperarError('contacto.telefonoAlternativo', (v) => {
      v.contacto.telefonoAlternativo = telefono;
    });
  });

  it.each(['0310', '031000', '0310A'])('codigoPostal: %s', (codigoPostal) => {
    esperarError('domicilio.codigoPostal', (v) => {
      v.domicilio.codigoPostal = codigoPostal;
    });
  });

  it.each(['0', '-100.00', '100.123', 'mil', '12345678901'])('ingresoMensual: %s', (ingreso) => {
    esperarError('informacionLaboral.ingresoMensual', (v) => {
      v.informacionLaboral.ingresoMensual = ingreso;
    });
  });

  it.each(['Côte d’Ivoire', 'Guinea-Bisáu', 'Myanmar (Birmania)', 'Timor-Leste', "O'Higgins"])(
    'nacionalidadValida: %s',
    (nacionalidad) => {
      esperarValido((v) => {
        v.datosPersonales.nacionalidad = nacionalidad;
      });
    },
  );

  it.each(['Mexicana 2', 'País 123'])('nacionalidadInvalida: %s', (nacionalidad) => {
    esperarError('datosPersonales.nacionalidad', (v) => {
      v.datosPersonales.nacionalidad = nacionalidad;
    });
  });

  it('textoLibreRechazaMarcado', () => {
    esperarError('domicilio.calle', (v) => {
      v.domicilio.calle = '<script>';
    });
  });

  it('contrasenaQueNoCumpleYConfirmacionDistinta', () => {
    esperarError('password', (v) => {
      v.password = 'corta';
      v.confirmacion = 'corta';
    });
    esperarError('confirmacion', (v) => {
      v.confirmacion = 'Otra#2026x';
    });
  });
});

describe('aSolicitudRegistro', () => {
  it('recortaPoneMayusculasConvierteVaciosANullYQuitaLaConfirmacion', () => {
    const valores = valido();
    valores.datosPersonales.nombre = '  Juan ';
    valores.datosPersonales.curp = 'pelj900515hdfrpn07';
    valores.datosPersonales.rfc = 'pelj900515ab1';
    valores.contacto.correo = ' Juan.Perez@Correo.com ';

    const solicitud = aSolicitudRegistro(valores);

    expect(solicitud).not.toHaveProperty('confirmacion');
    expect(solicitud.datosPersonales).toMatchObject({
      nombre: 'Juan',
      segundoNombre: null,
      curp: 'PELJ900515HDFRPN07',
      rfc: 'PELJ900515AB1',
    });
    expect(solicitud.contacto).toEqual({
      correo: 'juan.perez@correo.com',
      telefonoMovil: '5512345678',
      telefonoAlternativo: null,
    });
    expect(solicitud.domicilio.numeroInterior).toBeNull();
    expect(solicitud.informacionLaboral.ingresoMensual).toBe(25000.5);
    expect(solicitud.password).toBe('Secreta#2026');
  });
});
