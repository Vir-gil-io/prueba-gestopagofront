'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { z } from 'zod';
import { borrarDeSesion, escribirEnSesion, leerDeSesion } from '@/compartido/almacenSesion';
import { esquemaEnvioCodigo, esquemaMetodo, type EnvioCodigo } from '@/compartido/contrato/autenticacion';

/** Lo que /ingresar deja a /ingresar/verificacion. Va en sessionStorage: muere con la pestaña. */
export const CLAVE_VERIFICACION = 'ventanilla:verificacion';

const esquemaEstado = z.object({
  metodos: z.array(esquemaMetodo).min(1),
  expiraEn: z.number(),
  correoEnmascarado: z.string(),
  siguiente: z.string().nullable(),
  /**
   * Último código por correo de este ingreso. Al recargar la página no se pide otro: uno nuevo invalidaría el que ya
   * está en la bandeja y gastaría uno de los 5 envíos por hora.
   */
  envio: esquemaEnvioCodigo.extend({ enviadoEn: z.number() }).optional(),
});

export type EstadoVerificacion = z.infer<typeof esquemaEstado>;

/**
 * Respaldo en memoria para cuando el navegador no deja escribir en sessionStorage (bloqueado por privacidad o sin
 * espacio): el paso de /ingresar a /ingresar/verificacion es una navegación dentro de la aplicación y lo conserva;
 * solo una recarga lo pierde, y entonces la verificación pide ingresar de nuevo.
 */
let respaldo: string | null = null;

function escribir(texto: string): void {
  respaldo = escribirEnSesion(CLAVE_VERIFICACION, texto) ? null : texto;
}

function leer(): string | null {
  return respaldo ?? leerDeSesion(CLAVE_VERIFICACION);
}

export function guardarVerificacion(estado: EstadoVerificacion): void {
  escribir(JSON.stringify(estado));
}

/** Anota el envío en la verificación en curso. Un ingreso nuevo la reescribe completa y lo olvida. */
export function anotarEnvioCorreo(envio: EnvioCodigo, enviadoEn: number): void {
  const actual = interpretar(leer());
  if (actual) {
    escribir(JSON.stringify({ ...actual, envio: { ...envio, enviadoEn } }));
  }
}

export function borrarVerificacion(): void {
  respaldo = null;
  borrarDeSesion(CLAVE_VERIFICACION);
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
