import { z } from 'zod';
import { revisarConfirmacion, revisarContrasenaNueva } from '@/compartido/validacion/contrasenaNueva';
import { esquemaIngreso } from './ingreso';

/** Paso 1: el correo, con las mismas reglas que en el ingreso. */
export const esquemaSolicitudRestablecimiento = z.object({ correo: esquemaIngreso.shape.correo });

export type DatosSolicitudRestablecimiento = z.output<typeof esquemaSolicitudRestablecimiento>;

/** Paso 2: el código del correo (se aceptan espacios al pegarlo), la contraseña nueva y su confirmación. */
export const esquemaRestablecimiento = z
  .object({
    codigo: z
      .string()
      .transform((valor) => valor.replace(/\s/g, ''))
      .pipe(z.string().min(1, 'Escribe el código.').regex(/^\d{6}$/, 'El código tiene 6 dígitos.')),
    nueva: z.string().superRefine(revisarContrasenaNueva),
    confirmacion: z.string(),
  })
  .superRefine(revisarConfirmacion);

export type DatosRestablecimiento = z.output<typeof esquemaRestablecimiento>;
