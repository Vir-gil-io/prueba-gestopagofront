import type { Pagina } from '@/compartido/contrato/comun';
import type { Pago } from '@/compartido/contrato/pagos';
import { pedir } from '@/compartido/http/api';

/** Compras por página: en un teléfono caben sin un desplazamiento largo. */
export const TAMANIO_HISTORIAL = 10;

/** Compras APLICADAS del cliente de la sesión (Spring filtra por el JWT), la más reciente primero. */
export function consultarHistorial(pagina: number, signal?: AbortSignal): Promise<Pagina<Pago>> {
  return pedir<Pagina<Pago>>(
    '/api/pagos/consulta',
    { estatus: 'APLICADO', pagina, tamanio: TAMANIO_HISTORIAL },
    signal ? { signal } : {},
  );
}

/** Una compra aplicada del cliente, o `null` si no existe, es de otro cliente o no está aplicada. */
export async function consultarCompra(id: number, signal?: AbortSignal): Promise<Pago | null> {
  const resultado = await pedir<Pagina<Pago>>(
    '/api/pagos/consulta',
    { id, estatus: 'APLICADO', pagina: 0, tamanio: 1 },
    signal ? { signal } : {},
  );
  const pago = resultado.contenido[0];
  return pago?.id === id && pago.estatus === 'APLICADO' ? pago : null;
}
