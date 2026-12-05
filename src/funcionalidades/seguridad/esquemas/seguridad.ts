import { z } from 'zod';
import { cumpleContrasena } from '@/compartido/validacion/contrasena';
import { esquemaCodigo } from '../../autenticacion/esquemas/ingreso';

/** Contraseña actual, la nueva con la política de Spring y su confirmación. */
export const esquemaCambioContrasena = z
  .object({
    actual: z.string().min(1, 'Escribe tu contraseña actual.'),
    nueva: z.string().superRefine((valor, ctx) => {
      if (!valor) {
        ctx.addIssue({ code: 'custom', message: 'Escribe una contraseña nueva.' });
      } else if (!cumpleContrasena(valor)) {
        ctx.addIssue({ code: 'custom', message: 'Tu contraseña nueva aún no cumple todos los requisitos de la lista.' });
      }
    }),
    confirmacion: z.string(),
  })
  .superRefine((valores, ctx) => {
    if (!valores.confirmacion) {
      ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Escribe otra vez tu contraseña nueva.' });
    } else if (valores.confirmacion !== valores.nueva) {
      ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Las contraseñas no coinciden.' });
    }
  });

export type ValoresCambioContrasena = z.input<typeof esquemaCambioContrasena>;

/** El código de 6 dígitos de la app, con los mismos mensajes que en el ingreso. */
export const esquemaCodigoTotp = esquemaCodigo('TOTP');

export type ValoresCodigoTotp = z.input<typeof esquemaCodigoTotp>;
