import type { Pago } from '@/compartido/contrato/pagos';
import type { ErrorApi } from '@/compartido/http/ErrorApi';

/**
 * Estados de una compra. Regla central: después de enviar, si no hay una respuesta clara (tiempo agotado, red o
 * error del servidor) se verifica por la clave de idempotencia y nunca se reenvía sin verificar.
 */
export type CausaVerificacion = 'TIEMPO_AGOTADO' | 'SIN_CONEXION' | 'ERROR_SERVIDOR' | 'RECARGA';

export type EstadoCompra =
  | { tipo: 'lista' }
  | { tipo: 'enviando'; desde: number }
  | { tipo: 'verificando'; causa: CausaVerificacion; segundaRevision?: boolean }
  | { tipo: 'aplicada'; pago: Pago }
  | { tipo: 'rechazada'; mensaje: string; pago: Pago | null }
  | { tipo: 'pendiente'; pago: Pago }
  | { tipo: 'no_enviada'; mensaje: string; reintentable: boolean }
  | { tipo: 'sin_confirmar' };

export type EventoCompra =
  | { tipo: 'PAGAR'; ahora: number }
  | { tipo: 'RESPUESTA'; pago: Pago }
  | { tipo: 'ERROR'; error: ErrorApi }
  | { tipo: 'VERIFICADO'; pago: Pago | null }
  | { tipo: 'VERIFICACION_FALLIDA' }
  | { tipo: 'REINTENTAR'; ahora: number };

export const MENSAJE_SIN_CARGO = 'No se realizó el cargo. Puedes intentarlo de nuevo.';
export const MENSAJE_RECHAZO = 'El proveedor rechazó el pago y el importe se reintegró a tu saldo.';

export function estadoDePago(pago: Pago): EstadoCompra {
  switch (pago.estatus) {
    case 'APLICADO':
      return { tipo: 'aplicada', pago };
    case 'RECHAZADO':
      return { tipo: 'rechazada', mensaje: MENSAJE_RECHAZO, pago };
    default:
      return { tipo: 'pendiente', pago };
  }
}

/** Qué hacer con un error al enviar. `null`: no cambia (un 401 lo atiende el manejador global de sesión). */
function estadoDeError(error: ErrorApi): EstadoCompra | null {
  const { status, tipo, message } = error;
  if (status === 401) {
    return null;
  }
  if (tipo === 'PAGO_RECHAZADO' || tipo === 'PAGO_NO_PROCESADO') {
    return { tipo: 'rechazada', mensaje: message, pago: null };
  }
  if (status === 504) {
    return { tipo: 'verificando', causa: 'TIEMPO_AGOTADO' };
  }
  if (status === 0 || tipo === 'BFF_SIN_CONEXION') {
    return { tipo: 'verificando', causa: 'SIN_CONEXION' };
  }
  if (tipo === 'PAGOS_NO_DISPONIBLES' || (status >= 400 && status < 500)) {
    return { tipo: 'no_enviada', mensaje: message, reintentable: false };
  }
  // 5xx, o un 2xx que no se pudo leer: el pago pudo registrarse.
  return { tipo: 'verificando', causa: 'ERROR_SERVIDOR' };
}

export function transicion(estado: EstadoCompra, evento: EventoCompra): EstadoCompra {
  switch (evento.tipo) {
    case 'PAGAR':
      return estado.tipo === 'lista' ? { tipo: 'enviando', desde: evento.ahora } : estado;
    case 'RESPUESTA':
      return estado.tipo === 'enviando' ? estadoDePago(evento.pago) : estado;
    case 'ERROR':
      return estado.tipo === 'enviando' ? (estadoDeError(evento.error) ?? estado) : estado;
    case 'VERIFICADO':
      if (estado.tipo !== 'verificando') {
        return estado;
      }
      if (evento.pago) {
        return estadoDePago(evento.pago);
      }
      // La primera consulta pudo llegar antes que el envío (los dos esperando a que Spring despierte): se revisa una
      // vez más antes de afirmar que no hubo cargo.
      return estado.segundaRevision
        ? { tipo: 'no_enviada', mensaje: MENSAJE_SIN_CARGO, reintentable: true }
        : { tipo: 'verificando', causa: estado.causa, segundaRevision: true };
    case 'VERIFICACION_FALLIDA':
      return estado.tipo === 'verificando' ? { tipo: 'sin_confirmar' } : estado;
    case 'REINTENTAR':
      if (estado.tipo === 'no_enviada' && estado.reintentable) {
        return { tipo: 'enviando', desde: evento.ahora };
      }
      return estado.tipo === 'sin_confirmar' ? { tipo: 'verificando', causa: 'ERROR_SERVIDOR' } : estado;
  }
}

/** Estados en los que la operación ya terminó y la clave se descarta. */
export function esFinal(estado: EstadoCompra): boolean {
  return (
    estado.tipo === 'aplicada' ||
    estado.tipo === 'rechazada' ||
    estado.tipo === 'pendiente' ||
    (estado.tipo === 'no_enviada' && !estado.reintentable)
  );
}
