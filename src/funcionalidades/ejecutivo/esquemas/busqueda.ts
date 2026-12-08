import { z } from 'zod';
import { CURP_REGEX } from '@/compartido/validacion/curp';
import { CORREO, DIEZ_DIGITOS, NOMBRE_PERSONA } from '@/compartido/validacion/reglas';
import { RFC_REGEX } from '@/compartido/validacion/rfc';

export const CRITERIOS = [
  { valor: 'nombre', etiqueta: 'Nombre y apellidos' },
  { valor: 'curp', etiqueta: 'CURP' },
  { valor: 'rfc', etiqueta: 'RFC' },
  { valor: 'numeroCuenta', etiqueta: 'Número de cuenta' },
  { valor: 'correo', etiqueta: 'Correo' },
] as const;

export type Criterio = (typeof CRITERIOS)[number]['valor'];

/** Lo que se envía a /clientes/consulta además de la página: Spring exige que se cumplan todos. */
export type CriteriosClientes = Partial<
  Record<'nombre' | 'apellidoPaterno' | 'apellidoMaterno' | 'curp' | 'rfc' | 'numeroCuenta' | 'correo', string>
>;

export interface ValoresBusqueda {
  criterio: Criterio;
  texto: string;
}

const MENSAJES: Record<Criterio, string> = {
  nombre: 'Escribe nombre y apellidos solo con letras, por ejemplo: Juan Pérez López.',
  curp: 'Revisa la CURP: son 18 letras y números.',
  rfc: 'Revisa el RFC: son 12 o 13 letras y números.',
  numeroCuenta: 'El número de cuenta tiene 10 dígitos.',
  correo: 'Revisa el correo, por ejemplo: nombre@dominio.com.',
};

/**
 * Spring compara nombre y apellidos por separado (sin acentos ni mayúsculas). La primera palabra es el nombre de
 * pila; con dos palabras la segunda es el apellido paterno, y con tres o más, las dos últimas son los apellidos.
 */
export function criteriosDeNombre(texto: string): CriteriosClientes | null {
  const palabras = texto.trim().split(/\s+/).filter(Boolean);
  const [nombre] = palabras;
  if (!nombre) {
    return null;
  }
  let criterios: CriteriosClientes = { nombre };
  if (palabras.length === 2) {
    criterios = { nombre, apellidoPaterno: palabras[1] };
  } else if (palabras.length >= 3) {
    criterios = { nombre, apellidoPaterno: palabras.at(-2), apellidoMaterno: palabras.at(-1) };
  }
  const validos = Object.values(criterios).every(
    (parte) => parte !== undefined && parte.length >= 2 && parte.length <= 50 && NOMBRE_PERSONA.test(parte),
  );
  return validos ? criterios : null;
}

/** Normaliza como Spring (CURP y RFC en mayúsculas, correo en minúsculas) y valida antes de enviar. */
function criteriosDe({ criterio, texto }: ValoresBusqueda): CriteriosClientes | null {
  const limpio = texto.trim();
  switch (criterio) {
    case 'nombre':
      return criteriosDeNombre(limpio);
    case 'curp': {
      const curp = limpio.toUpperCase();
      return CURP_REGEX.test(curp) ? { curp } : null;
    }
    case 'rfc': {
      const rfc = limpio.toUpperCase();
      return RFC_REGEX.test(rfc) ? { rfc } : null;
    }
    case 'numeroCuenta':
      return DIEZ_DIGITOS.test(limpio) ? { numeroCuenta: limpio } : null;
    case 'correo': {
      const correo = limpio.toLowerCase();
      return correo.length <= 100 && CORREO.test(correo) ? { correo } : null;
    }
  }
}

/** Texto vacío: sin criterios, Spring lista a todos los clientes. */
export const esquemaBusqueda = z
  .object({ criterio: z.enum(['nombre', 'curp', 'rfc', 'numeroCuenta', 'correo']), texto: z.string() })
  .transform((valores, contexto): CriteriosClientes => {
    if (!valores.texto.trim()) {
      return {};
    }
    const criterios = criteriosDe(valores);
    if (!criterios) {
      contexto.addIssue({ code: 'custom', path: ['texto'], message: MENSAJES[valores.criterio] });
      return z.NEVER;
    }
    return criterios;
  });
