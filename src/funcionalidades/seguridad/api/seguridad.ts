import type { CodigosRecuperacion } from '@/compartido/contrato/seguridad';
import { pedir } from '@/compartido/http/api';

/** Lo que el BFF devuelve al iniciar el enrolamiento: el QR ya dibujado (data URL) y la clave en grupos de 4. */
export interface EnrolamientoWeb {
  qr: string;
  secreto: string;
}

export function cambiarContrasena(datos: { actual: string; nueva: string }): Promise<Record<string, never>> {
  return pedir<Record<string, never>>('/api/auth/contrasena/cambio', datos);
}

/** Genera un secreto pendiente; no cambia nada hasta que se activa con un código de la app. */
export function iniciarEnrolamiento(): Promise<EnrolamientoWeb> {
  return pedir<EnrolamientoWeb>('/api/auth/totp/enrolamiento');
}

/** Activa la app y devuelve los 10 códigos de recuperación, que no se vuelven a mostrar. */
export function activarTotp(codigo: string): Promise<CodigosRecuperacion> {
  return pedir<CodigosRecuperacion>('/api/auth/totp/activacion', { codigo });
}

/** Quita la app y anula los códigos de recuperación. */
export function desactivarTotp(codigo: string): Promise<Record<string, never>> {
  return pedir<Record<string, never>>('/api/auth/totp/desactivacion', { codigo });
}

/** Diez códigos nuevos; los anteriores dejan de servir. */
export function regenerarCodigos(codigo: string): Promise<CodigosRecuperacion> {
  return pedir<CodigosRecuperacion>('/api/auth/recuperacion/regeneracion', { codigo });
}
