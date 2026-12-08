import type { Pago } from '@/compartido/contrato/pagos';
import type { SeleccionCompra } from '@/funcionalidades/catalogo/seleccion';

/** Pago de una recarga Telcel de $50 ya aplicada. */
export function pago(cambios: Partial<Pago> = {}): Pago {
  return {
    id: 41,
    numeroCuenta: '1234564821',
    idServicio: 133,
    idProducto: 2,
    servicio: 'Telcel',
    producto: 'Telcel $50',
    referencia: null,
    telefono: '5512345678',
    monto: 50,
    comision: 0,
    total: 50,
    estatus: 'APLICADO',
    descripcionEstatus: null,
    numeroAutorizacion: 'AUT889120',
    pin: null,
    instrucciones: null,
    fechaCreacion: '2026-12-04T16:42:00Z',
    fechaResolucion: '2026-12-04T16:42:03Z',
    ...cambios,
  };
}

/** Lo que el detalle guarda al elegir Telcel $50 para el 55 1234 5678. */
export function seleccion(cambios: Partial<SeleccionCompra> = {}): SeleccionCompra {
  return {
    idServicio: 133,
    servicio: 'Telcel',
    urlLogo: null,
    idProducto: 2,
    producto: 'Telcel $50',
    tipoFront: 1,
    datoPago: 'TELEFONO',
    monto: 50,
    comision: 0,
    total: 50,
    referencia: null,
    telefono: '5512345678',
    ...cambios,
  };
}
