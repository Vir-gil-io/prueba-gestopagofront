import { z } from 'zod';
import type { MetodoSegundoFactor } from '@/compartido/contrato/autenticacion';

/** El ingreso no aplica la política de contraseñas: solo pide los dos datos. */
export const esquemaIngreso = z.object({
  correo: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Escribe tu correo.')
    .pipe(z.email('Escribe un correo válido, como nombre@dominio.com.')),
  password: z.string().min(1, 'Escribe tu contraseña.'),
});

export type DatosIngreso = z.output<typeof esquemaIngreso>;

const CODIGO_SEIS_DIGITOS = z.string().trim().min(1, 'Escribe el código.').regex(/^\d{6}$/, 'El código tiene 6 dígitos.');

// Spring quita guiones y espacios del código de recuperación (XXXXX-XXXXX) antes de compararlo.
const CODIGO_RECUPERACION = z
  .string()
  .trim()
  .toUpperCase()
  .min(1, 'Escribe tu código de recuperación.')
  .refine(
    (codigo) => /^[A-Z0-9]{10}$/.test(codigo.replace(/[\s-]/g, '')),
    'El código de recuperación tiene 10 letras y números, como ABCDE-23456.',
  );

export function esquemaCodigo(metodo: MetodoSegundoFactor) {
  return z.object({ codigo: metodo === 'RECUPERACION' ? CODIGO_RECUPERACION : CODIGO_SEIS_DIGITOS });
}

/** Limpia lo que se escribe o pega: solo dígitos, o letras, números y guiones en mayúsculas. */
export function limpiarCodigo(metodo: MetodoSegundoFactor, valor: string): string {
  return metodo === 'RECUPERACION' ? valor.toUpperCase().replace(/[^A-Z0-9-]/g, '') : valor.replace(/\D/g, '');
}
