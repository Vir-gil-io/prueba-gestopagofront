import { z } from 'zod';
import {
  esquemaEstadoCivil,
  esquemaSexo,
  type EstadoCivil,
  type RegistroCliente,
  type Sexo,
} from '@/compartido/contrato/clientes';
import { cumpleContrasena } from '@/compartido/validacion/contrasena';
import { coincidenciasCurp, fechaDeCurp, validarCurp } from '@/compartido/validacion/curp';
import {
  CINCO_DIGITOS,
  CORREO,
  DIEZ_DIGITOS,
  edadCumplida,
  fechaLegible,
  hoyEnMexico,
  NOMBRE_LUGAR,
  NOMBRE_PERSONA,
  partesDeFecha,
  TEXTO_LIBRE,
} from '@/compartido/validacion/reglas';
import { coincideRfcConFecha, fechaDeRfc, RFC_REGEX } from '@/compartido/validacion/rfc';

/** Recorta y une acentos escritos por separado (é = e + ´) para que cuenten como una letra. */
export function limpiar(valor: string): string {
  return valor.trim().normalize('NFC');
}

/** El ingreso se puede escribir con comas o con el signo de pesos: "$25,000.50". */
export function limpiarImporte(valor: string): string {
  return valor.replace(/[\s,$]/g, '');
}

export const ETIQUETAS_SEXO: Record<Sexo, string> = { H: 'Hombre', M: 'Mujer', X: 'No binario' };

export const ETIQUETAS_ESTADO_CIVIL: Record<EstadoCivil, string> = {
  SOLTERO: 'Soltero(a)',
  CASADO: 'Casado(a)',
  UNION_LIBRE: 'Unión libre',
  SEPARADO: 'Separado(a)',
  DIVORCIADO: 'Divorciado(a)',
  VIUDO: 'Viudo(a)',
};

export const MENSAJES = {
  curpDigito: 'El último dígito de la CURP no corresponde. Revisa que esté bien escrita.',
  curpFormato: 'La CURP no tiene un formato válido. Revísala letra por letra.',
  rfcFormato: 'El RFC no tiene un formato válido. Revisa la fecha y la homoclave.',
  curpCoincide: 'La fecha de la CURP coincide con tu fecha de nacimiento.',
  rfcCoincide: 'La fecha del RFC coincide con tu fecha de nacimiento.',
  fechaCurp: (curp: string) => `La CURP indica otra fecha de nacimiento (${fechaLegible(fechaDeCurp(curp) ?? '')}).`,
  sexoCurp: (curp: string) => {
    const letra = curp.toUpperCase().charAt(10);
    const etiqueta = esquemaSexo.safeParse(letra).success ? ETIQUETAS_SEXO[letra as Sexo] : letra;
    return `La CURP indica el sexo «${etiqueta}». Revisa la CURP o el sexo que elegiste.`;
  },
  fechaRfc: (rfc: string) => {
    const fecha = fechaDeRfc(rfc) ?? '';
    return `El RFC indica otra fecha de nacimiento (${fecha.slice(4, 6)}/${fecha.slice(2, 4)}/${fecha.slice(0, 2)}).`;
  },
};

type Validador = (valor: string) => string | null;

/** Campo de texto: `requerido` es el mensaje cuando viene vacío (null = opcional); luego, el primer validador que falle. */
function texto(requerido: string | null, ...validadores: Validador[]) {
  return z.string().superRefine((crudo, ctx) => {
    const valor = limpiar(crudo);
    const mensaje = valor === '' ? requerido : validadores.reduce<string | null>((previo, validar) => previo ?? validar(valor), null);
    if (mensaje) {
      ctx.addIssue({ code: 'custom', message: mensaje });
    }
  });
}

const nombrePersona: Validador = (valor) => {
  if (!NOMBRE_PERSONA.test(valor)) {
    return 'Usa solo letras y espacios.';
  }
  if (valor.length < 2) {
    return 'Escribe al menos 2 letras.';
  }
  return valor.length > 50 ? 'Usa máximo 50 letras.' : null;
};

const nombreLugar: Validador = (valor) => {
  if (!NOMBRE_LUGAR.test(valor)) {
    return 'Usa solo letras, espacios, puntos, guiones, apóstrofos o paréntesis.';
  }
  return valor.length < 2 || valor.length > 50 ? 'Debe tener entre 2 y 50 caracteres.' : null;
};

function textoLibre(maximo: number): Validador {
  return (valor) => {
    if (!TEXTO_LIBRE.test(valor)) {
      return "Usa solo letras, números, espacios y los signos . , # ' / & ( ) -";
    }
    return valor.length > maximo ? `Usa máximo ${maximo} caracteres.` : null;
  };
}

const telefono: Validador = (valor) => (DIEZ_DIGITOS.test(valor) ? null : 'El teléfono debe tener 10 dígitos.');

const fechaNacimiento: Validador = (valor) => {
  if (!partesDeFecha(valor)) {
    return 'Escribe una fecha válida.';
  }
  if (valor >= hoyEnMexico()) {
    return 'La fecha de nacimiento debe ser anterior a hoy.';
  }
  const edad = edadCumplida(valor) ?? 0;
  if (edad < 18) {
    return 'Debes tener al menos 18 años para abrir una cuenta.';
  }
  return edad > 120 ? 'Revisa el año: la fecha indica más de 120 años.' : null;
};

const curp: Validador = (valor) => {
  if (valor.length !== 18) {
    return `La CURP tiene 18 caracteres; escribiste ${valor.length}.`;
  }
  const { formato, digito } = validarCurp(valor);
  if (!formato) {
    return MENSAJES.curpFormato;
  }
  return digito ? null : MENSAJES.curpDigito;
};

const rfc: Validador = (valor) => {
  if (valor.length < 12 || valor.length > 13) {
    return `El RFC tiene 13 caracteres con homoclave (12 si es de empresa); escribiste ${valor.length}.`;
  }
  return RFC_REGEX.test(valor) ? null : MENSAJES.rfcFormato;
};

const correo: Validador = (valor) => {
  if (valor.length > 100) {
    return 'El correo no puede pasar de 100 caracteres.';
  }
  if (!CORREO.test(valor)) {
    return 'Escribe un correo válido, como nombre@dominio.com.';
  }
  return (valor.split('@')[0]?.length ?? 0) > 64 ? 'La parte antes de la @ no puede pasar de 64 caracteres.' : null;
};

const ingresoMensual: Validador = (crudo) => {
  const valor = limpiarImporte(crudo);
  if (!/^\d+(\.\d+)?$/.test(valor)) {
    return 'Escribe una cantidad en pesos, por ejemplo 25000.50.';
  }
  const [enteros = '', decimales = ''] = valor.split('.');
  if (decimales.length > 2) {
    return 'Usa máximo 2 decimales.';
  }
  if (enteros.replace(/^0+/, '').length > 10) {
    return 'La cantidad admite hasta 10 dígitos antes del punto.';
  }
  return Number(valor) > 0 ? null : 'Escribe una cantidad mayor a cero.';
};

const esObjeto = (payload: { value: unknown }) => typeof payload.value === 'object' && payload.value !== null;

const datosPersonales = z
  .object({
    nombre: texto('Escribe tu nombre.', nombrePersona),
    segundoNombre: texto(null, nombrePersona),
    apellidoPaterno: texto('Escribe tu apellido paterno.', nombrePersona),
    apellidoMaterno: texto('Escribe tu apellido materno.', nombrePersona),
    fechaNacimiento: texto('Escribe tu fecha de nacimiento.', fechaNacimiento),
    curp: texto('Escribe tu CURP.', (valor) => curp(valor.toUpperCase())),
    rfc: texto('Escribe tu RFC.', (valor) => rfc(valor.toUpperCase())),
    sexo: texto('Elige el sexo que aparece en tu CURP.', (valor) =>
      esquemaSexo.safeParse(valor).success ? null : 'Elige una de las opciones.',
    ),
    nacionalidad: texto('Elige tu nacionalidad.', nombreLugar),
    estadoCivil: texto('Elige tu estado civil.', (valor) =>
      esquemaEstadoCivil.safeParse(valor).success ? null : 'Elige una de las opciones.',
    ),
  })
  // Igual que @DatosCoherentes: la CURP debe coincidir con la fecha y el sexo, y el RFC con la fecha. Corre aunque
  // otro campo del paso tenga error, para mostrar todo de una vez.
  .superRefine(
    (datos, ctx) => {
      const valorCurp = limpiar(datos.curp).toUpperCase();
      const { formato, digito } = validarCurp(valorCurp);
      const sexo = esquemaSexo.safeParse(datos.sexo);
      if (formato && digito) {
        const coincide = coincidenciasCurp(valorCurp, datos.fechaNacimiento, sexo.success ? sexo.data : '');
        if (coincide.fecha === false) {
          ctx.addIssue({ code: 'custom', path: ['curp'], message: MENSAJES.fechaCurp(valorCurp) });
        } else if (coincide.sexo === false) {
          ctx.addIssue({ code: 'custom', path: ['curp'], message: MENSAJES.sexoCurp(valorCurp) });
        }
      }
      const valorRfc = limpiar(datos.rfc).toUpperCase();
      if (coincideRfcConFecha(valorRfc, datos.fechaNacimiento) === false) {
        ctx.addIssue({ code: 'custom', path: ['rfc'], message: MENSAJES.fechaRfc(valorRfc) });
      }
    },
    { when: esObjeto },
  );

export const esquemaRegistro = z
  .object({
    datosPersonales,
    contacto: z.object({
      correo: texto('Escribe tu correo.', correo),
      telefonoMovil: texto('Escribe tu teléfono celular.', telefono),
      telefonoAlternativo: texto(null, telefono),
    }),
    domicilio: z.object({
      calle: texto('Escribe tu calle.', textoLibre(100)),
      numeroExterior: texto('Escribe el número exterior.', textoLibre(10)),
      numeroInterior: texto(null, textoLibre(10)),
      colonia: texto('Escribe o elige tu colonia.', textoLibre(80)),
      municipio: texto('Escribe tu municipio o alcaldía.', textoLibre(80)),
      estado: texto('Elige tu estado.', nombreLugar),
      codigoPostal: texto('Escribe tu código postal.', (valor) =>
        CINCO_DIGITOS.test(valor) ? null : 'El código postal tiene 5 dígitos.',
      ),
      pais: texto('Elige el país.', nombreLugar),
    }),
    informacionLaboral: z.object({
      ocupacion: texto('Escribe tu ocupación.', textoLibre(60)),
      empresa: texto('Escribe dónde trabajas.', textoLibre(100)),
      ingresoMensual: texto('Escribe tu ingreso mensual.', ingresoMensual),
    }),
    password: z.string().superRefine((valor, ctx) => {
      if (!valor) {
        ctx.addIssue({ code: 'custom', message: 'Escribe una contraseña.' });
      } else if (!cumpleContrasena(valor)) {
        ctx.addIssue({ code: 'custom', message: 'Tu contraseña aún no cumple todos los requisitos de la lista.' });
      }
    }),
    confirmacion: z.string(),
  })
  .superRefine(
    (valores, ctx) => {
      if (!valores.confirmacion) {
        ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Escribe otra vez tu contraseña.' });
      } else if (valores.confirmacion !== valores.password) {
        ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Las contraseñas no coinciden.' });
      }
    },
    { when: esObjeto },
  );

/** Lo que se captura: todo como texto, con la forma de `RegistroCliente` más la confirmación de la contraseña. */
export type ValoresRegistro = z.input<typeof esquemaRegistro>;

export function valoresIniciales(): ValoresRegistro {
  return {
    datosPersonales: {
      nombre: '',
      segundoNombre: '',
      apellidoPaterno: '',
      apellidoMaterno: '',
      fechaNacimiento: '',
      sexo: '',
      curp: '',
      rfc: '',
      nacionalidad: 'México',
      estadoCivil: '',
    },
    contacto: { correo: '', telefonoMovil: '', telefonoAlternativo: '' },
    domicilio: {
      pais: 'México',
      codigoPostal: '',
      estado: '',
      municipio: '',
      colonia: '',
      calle: '',
      numeroExterior: '',
      numeroInterior: '',
    },
    informacionLaboral: { ocupacion: '', empresa: '', ingresoMensual: '' },
    password: '',
    confirmacion: '',
  };
}

function opcional(valor: string): string | null {
  const limpio = limpiar(valor);
  return limpio === '' ? null : limpio;
}

/** Valores ya validados → cuerpo de `POST /clientes`. La confirmación no viaja. */
export function aSolicitudRegistro(valores: ValoresRegistro): RegistroCliente {
  const { datosPersonales: datos, contacto, domicilio, informacionLaboral: trabajo } = valores;
  return {
    datosPersonales: {
      nombre: limpiar(datos.nombre),
      segundoNombre: opcional(datos.segundoNombre),
      apellidoPaterno: limpiar(datos.apellidoPaterno),
      apellidoMaterno: limpiar(datos.apellidoMaterno),
      fechaNacimiento: limpiar(datos.fechaNacimiento),
      curp: limpiar(datos.curp).toUpperCase(),
      rfc: limpiar(datos.rfc).toUpperCase(),
      sexo: esquemaSexo.parse(datos.sexo),
      nacionalidad: limpiar(datos.nacionalidad),
      estadoCivil: esquemaEstadoCivil.parse(datos.estadoCivil),
    },
    contacto: {
      correo: limpiar(contacto.correo).toLowerCase(),
      telefonoMovil: limpiar(contacto.telefonoMovil),
      telefonoAlternativo: opcional(contacto.telefonoAlternativo),
    },
    domicilio: {
      calle: limpiar(domicilio.calle),
      numeroExterior: limpiar(domicilio.numeroExterior),
      numeroInterior: opcional(domicilio.numeroInterior),
      colonia: limpiar(domicilio.colonia),
      municipio: limpiar(domicilio.municipio),
      estado: limpiar(domicilio.estado),
      codigoPostal: limpiar(domicilio.codigoPostal),
      pais: limpiar(domicilio.pais),
    },
    informacionLaboral: {
      ocupacion: limpiar(trabajo.ocupacion),
      empresa: limpiar(trabajo.empresa),
      ingresoMensual: Number(limpiarImporte(trabajo.ingresoMensual)),
    },
    password: valores.password,
  };
}

type Grupo = 'datosPersonales' | 'contacto' | 'domicilio' | 'informacionLaboral';

/**
 * Rutas de todos los campos en el orden en que se ven (el de `valoresIniciales`): ubican los errores del servidor y
 * deciden qué campo enfocar primero.
 */
export const CAMPOS_REGISTRO: readonly string[] = [
  ...(['datosPersonales', 'contacto', 'domicilio', 'informacionLaboral'] as const satisfies readonly Grupo[]).flatMap(
    (grupo) => Object.keys(valoresIniciales()[grupo]).map((campo) => `${grupo}.${campo}`),
  ),
  'password',
  'confirmacion',
];
