import type { ErrorCampo, Sesion } from '@/compartido/contrato/comun';

export interface ExtrasErrorApi {
  errores?: ErrorCampo[];
  sesionActiva?: Sesion;
  reintentarEnSegundos?: number;
}

/**
 * Error que devuelve el BFF, ya listo para mostrarse: `message` es el mensaje del servidor y `tipo` es estable,
 * así que las pantallas deciden por `tipo` y nunca por el texto. `status` 0 significa que no hubo respuesta.
 */
export class ErrorApi extends Error {
  readonly status: number;
  readonly tipo: string;
  readonly errores: ErrorCampo[];
  readonly sesionActiva?: Sesion;
  readonly reintentarEnSegundos?: number;

  constructor(status: number, tipo: string, mensaje: string, extras: ExtrasErrorApi = {}) {
    super(mensaje);
    this.name = 'ErrorApi';
    this.status = status;
    this.tipo = tipo;
    this.errores = extras.errores ?? [];
    if (extras.sesionActiva) {
      this.sesionActiva = extras.sesionActiva;
    }
    if (extras.reintentarEnSegundos !== undefined) {
      this.reintentarEnSegundos = extras.reintentarEnSegundos;
    }
  }
}

/** Una respuesta 401, o 403 por usuario inactivo, significa que la sesión ya no sirve. */
export function sesionTerminada(error: unknown): error is ErrorApi {
  return (
    error instanceof ErrorApi && (error.status === 401 || (error.status === 403 && error.tipo === 'USUARIO_INACTIVO'))
  );
}
