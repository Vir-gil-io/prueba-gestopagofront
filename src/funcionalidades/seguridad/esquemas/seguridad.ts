import { z } from 'zod';
import { revisarConfirmacion, revisarContrasenaNueva } from '@/compartido/validacion/contrasenaNueva';
import { esquemaCodigo } from '../../autenticacion/esquemas/ingreso';

/** Contraseña actual, la nueva con la política de Spring y su confirmación. */
export const esquemaCambioContrasena = z
  .object({
    actual: z.string().min(1, 'Escribe tu contraseña actual.'),
    nueva: z.string().superRefine(revisarContrasenaNueva),
    confirmacion: z.string(),
  })
  .superRefine(revisarConfirmacion);

export type ValoresCambioContrasena = z.input<typeof esquemaCambioContrasena>;

/** El código de 6 dígitos de la app, con los mismos mensajes que en el ingreso. */
export const esquemaCodigoTotp = esquemaCodigo('TOTP');

export type ValoresCodigoTotp = z.input<typeof esquemaCodigoTotp>;
