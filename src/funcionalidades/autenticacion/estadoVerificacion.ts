'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { esquemaMetodo } from '@/compartido/contrato/autenticacion';

/** Lo que /ingresar deja a /ingresar/verificacion. Va en sessionStorage: muere con la pestaña. */
export const CLAVE_VERIFICACION = 'ventanilla:verificacion';

const esquemaEstado = z.object({
  metodos: z.array(esquemaMetodo).min(1),
  expiraEn: z.number(),
  correoEnmascarado: z.string(),
  siguiente: z.string().nullable(),
});

export type EstadoVerificacion = z.infer<typeof esquemaEstado>;

export function guardarVerificacion(estado: EstadoVerificacion): void {
  sessionStorage.setItem(CLAVE_VERIFICACION, JSON.stringify(estado));
}

export function borrarVerificacion(): void {
  sessionStorage.removeItem(CLAVE_VERIFICACION);
}

function leer(): string | null {
  try {
    return sessionStorage.getItem(CLAVE_VERIFICACION);
  } catch {
    return null;
  }
}

function interpretar(crudo: string | null): EstadoVerificacion | null {
  if (!crudo) {
    return null;
  }
  try {
    const resultado = esquemaEstado.safeParse(JSON.parse(crudo));
    return resultado.success ? resultado.data : null;
  } catch {
    return null;
  }
}

const sinSuscripcion = () => () => {};

/** `undefined` mientras se hidrata (el servidor no ve sessionStorage); `null` si no hay verificación en curso. */
export function useVerificacionGuardada(): EstadoVerificacion | null | undefined {
  const crudo = useSyncExternalStore<string | null | undefined>(sinSuscripcion, leer, () => undefined);
  return useMemo(() => (crudo === undefined ? undefined : interpretar(crudo)), [crudo]);
}
