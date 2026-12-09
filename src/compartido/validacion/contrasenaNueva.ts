import type { z } from 'zod';
import { cumpleContrasena } from './contrasena';

/** La contraseña nueva con la política de Spring: se usa al cambiarla y al restablecerla. */
export function revisarContrasenaNueva(valor: string, ctx: z.RefinementCtx): void {
  if (!valor) {
    ctx.addIssue({ code: 'custom', message: 'Escribe una contraseña nueva.' });
  } else if (!cumpleContrasena(valor)) {
    ctx.addIssue({ code: 'custom', message: 'Tu contraseña nueva aún no cumple todos los requisitos de la lista.' });
  }
}

/** La confirmación repite la contraseña nueva. */
export function revisarConfirmacion(valores: { nueva: string; confirmacion: string }, ctx: z.RefinementCtx): void {
  if (!valores.confirmacion) {
    ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Escribe otra vez tu contraseña nueva.' });
  } else if (valores.confirmacion !== valores.nueva) {
    ctx.addIssue({ code: 'custom', path: ['confirmacion'], message: 'Las contraseñas no coinciden.' });
  }
}
