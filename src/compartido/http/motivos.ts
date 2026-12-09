import { DURACION_MAXIMA_MS } from '@/compartido/config';

const HORAS_MAXIMAS = DURACION_MAXIMA_MS / 3_600_000;

/**
 * Mensaje que ve la persona en /ingresar según por qué terminó su sesión (`?motivo=`). Spring responde
 * SESION_EXPIRADA tanto por inactividad como por la duración máxima; el front manda SESION_INACTIVIDAD o
 * SESION_LIMITE cuando sabe cuál fue, y SESION_EXPIRADA sin inventar una causa cuando no.
 */
const MENSAJES: Readonly<Record<string, string>> = Object.freeze({
  SESION_REEMPLAZADA: 'Cerramos esta sesión porque entraste desde otro dispositivo.',
  SESION_EXPIRADA: 'Tu sesión venció. Vuelve a ingresar.',
  SESION_INACTIVIDAD: 'Tu sesión se cerró por inactividad. Vuelve a ingresar.',
  SESION_LIMITE: `Tu sesión llegó a su límite de ${HORAS_MAXIMAS} horas. Vuelve a ingresar.`,
  SESION_CERRADA: 'Tu sesión se cerró. Vuelve a ingresar.',
  TOKEN_EXPIRADO: 'Ingresa para continuar.',
  TOKEN_INVALIDO: 'Ingresa para continuar.',
  NO_AUTENTICADO: 'Ingresa para continuar.',
  USUARIO_INACTIVO: 'Tu acceso está desactivado. Comunícate con tu ejecutivo.',
  CIERRE: 'Cerraste tu sesión.',
  VERIFICACION_VENCIDA: 'Tu verificación venció o se bloqueó. Ingresa de nuevo.',
  CONTRASENA_RESTABLECIDA: 'Listo, ya puedes entrar con tu nueva contraseña.',
});

/** El motivo llega en la URL: cualquier valor que no esté en la lista no muestra nada. */
export function mensajeDeMotivo(motivo: string | null): string | null {
  if (!motivo || !Object.hasOwn(MENSAJES, motivo)) {
    return null;
  }
  return MENSAJES[motivo] ?? null;
}
