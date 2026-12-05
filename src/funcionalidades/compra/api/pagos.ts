import type { Pagina } from '@/compartido/contrato/comun';
import type { Pago } from '@/compartido/contrato/pagos';
import { pedir } from '@/compartido/http/api';

export interface SolicitudPago {
  /** 8 a 64 caracteres [A-Za-z0-9-]: un UUID. La misma clave nunca genera dos cargos. */
  claveIdempotencia: string;
  numeroCuenta: string;
  idServicio: number;
  idProducto: number;
  referencia?: string;
  telefono?: string;
  monto: number;
}

/** El BFF espera hasta 70 s a Spring, que espera hasta 65 s al proveedor. */
export function enviarPago(solicitud: SolicitudPago): Promise<Pago> {
  return pedir<Pago>('/api/pagos', solicitud);
}

/** El pago registrado con esa clave, o `null` si el servidor no lo tiene (no hubo cargo). */
export async function pagoPorClave(claveIdempotencia: string, signal?: AbortSignal): Promise<Pago | null> {
  const pagina = await pedir<Pagina<Pago>>(
    '/api/pagos/consulta',
    { claveIdempotencia, pagina: 0, tamanio: 1 },
    signal ? { signal } : {},
  );
  return pagina.contenido[0] ?? null;
}

/** Pregunta al servidor por un pago en curso; pasados 62 s, Spring consulta al proveedor (confirmTx). */
export function verificarPago(id: number, signal?: AbortSignal): Promise<Pago> {
  return pedir<Pago>('/api/pagos/verificacion', { id }, signal ? { signal } : {});
}
