import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CLAVE_VERIFICACION,
  borrarVerificacion,
  guardarVerificacion,
  useVerificacionGuardada,
  type EstadoVerificacion,
} from './estadoVerificacion';

const ESTADO: EstadoVerificacion = {
  metodos: ['CORREO', 'TOTP'],
  expiraEn: 300,
  correoEnmascarado: 'j•••@gmail.com',
  siguiente: null,
};

/** Navegador con el almacenamiento bloqueado (política de privacidad o modo privado estricto): todo lanza. */
function bloquearAlmacenamiento() {
  const bloqueado = () => {
    throw new DOMException('El almacenamiento está bloqueado', 'SecurityError');
  };
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(bloqueado);
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(bloqueado);
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(bloqueado);
}

afterEach(() => {
  vi.restoreAllMocks();
  borrarVerificacion();
  sessionStorage.clear();
});

describe('estadoVerificacion', () => {
  it('sinAlmacenamientoLaVerificacionSigueDisponibleEnLaPestana', () => {
    bloquearAlmacenamiento();

    expect(() => guardarVerificacion(ESTADO)).not.toThrow();

    const { result } = renderHook(() => useVerificacionGuardada());
    expect(result.current).toEqual(ESTADO);
  });

  it('sinAlmacenamientoBorrarNoFallaYOlvidaLaVerificacion', () => {
    bloquearAlmacenamiento();
    guardarVerificacion(ESTADO);

    expect(() => borrarVerificacion()).not.toThrow();

    const { result } = renderHook(() => useVerificacionGuardada());
    expect(result.current).toBeNull();
  });

  it('conAlmacenamientoSobreviveARecargarLaPagina', () => {
    guardarVerificacion(ESTADO);

    expect(JSON.parse(sessionStorage.getItem(CLAVE_VERIFICACION) ?? '{}')).toEqual(ESTADO);
  });
});
