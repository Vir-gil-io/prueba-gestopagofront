import { describe, expect, it } from 'vitest';
import { mensajeDeMotivo } from './motivos';

describe('mensajeDeMotivo', () => {
  it('cadaMotivoTieneUnMensaje', () => {
    expect(mensajeDeMotivo('SESION_REEMPLAZADA')).toBe('Cerramos esta sesión porque entraste desde otro dispositivo.');
    expect(mensajeDeMotivo('SESION_EXPIRADA')).toBe('Tu sesión se cerró por inactividad. Vuelve a ingresar.');
    expect(mensajeDeMotivo('SESION_CERRADA')).toBe('Tu sesión se cerró. Vuelve a ingresar.');
    for (const motivo of ['TOKEN_EXPIRADO', 'TOKEN_INVALIDO', 'NO_AUTENTICADO']) {
      expect(mensajeDeMotivo(motivo)).toBe('Ingresa para continuar.');
    }
    expect(mensajeDeMotivo('USUARIO_INACTIVO')).toBe('Tu acceso está desactivado. Comunícate con tu ejecutivo.');
    expect(mensajeDeMotivo('CIERRE')).toBe('Cerraste tu sesión.');
    expect(mensajeDeMotivo('VERIFICACION_VENCIDA')).toBe('Tu verificación venció o se bloqueó. Ingresa de nuevo.');
  });

  it('unMotivoDesconocidoOVacioNoMuestraNada', () => {
    expect(mensajeDeMotivo(null)).toBeNull();
    expect(mensajeDeMotivo('<script>')).toBeNull();
    expect(mensajeDeMotivo('constructor')).toBeNull();
  });
});
