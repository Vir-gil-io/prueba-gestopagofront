import { describe, expect, it } from 'vitest';
import { mensajeDeMotivo } from './motivos';

describe('mensajeDeMotivo', () => {
  it('cadaMotivoTieneUnMensaje', () => {
    expect(mensajeDeMotivo('SESION_REEMPLAZADA')).toBe('Cerramos esta sesión porque entraste desde otro dispositivo.');
    // Spring responde SESION_EXPIRADA por inactividad y por la duración máxima; el front distingue cuando puede.
    expect(mensajeDeMotivo('SESION_EXPIRADA')).toBe('Tu sesión venció. Vuelve a ingresar.');
    expect(mensajeDeMotivo('SESION_INACTIVIDAD')).toBe('Tu sesión se cerró por inactividad. Vuelve a ingresar.');
    expect(mensajeDeMotivo('SESION_LIMITE')).toBe('Tu sesión llegó a su límite de 8 horas. Vuelve a ingresar.');
    expect(mensajeDeMotivo('SESION_CERRADA')).toBe('Tu sesión se cerró. Vuelve a ingresar.');
    for (const motivo of ['TOKEN_EXPIRADO', 'TOKEN_INVALIDO', 'NO_AUTENTICADO']) {
      expect(mensajeDeMotivo(motivo)).toBe('Ingresa para continuar.');
    }
    expect(mensajeDeMotivo('USUARIO_INACTIVO')).toBe('Tu acceso está desactivado. Comunícate con tu ejecutivo.');
    expect(mensajeDeMotivo('CIERRE')).toBe('Cerraste tu sesión.');
    expect(mensajeDeMotivo('VERIFICACION_VENCIDA')).toBe('Tu verificación venció o se bloqueó. Ingresa de nuevo.');
    expect(mensajeDeMotivo('CONTRASENA_RESTABLECIDA')).toBe('Listo, ya puedes entrar con tu nueva contraseña.');
  });

  it('unMotivoDesconocidoOVacioNoMuestraNada', () => {
    expect(mensajeDeMotivo(null)).toBeNull();
    expect(mensajeDeMotivo('<script>')).toBeNull();
    expect(mensajeDeMotivo('constructor')).toBeNull();
  });
});
