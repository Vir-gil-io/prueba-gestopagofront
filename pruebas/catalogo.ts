import type { Servicio } from '@/compartido/contrato/catalogo';
import type { Pagina } from '@/compartido/contrato/comun';
import type { Cuenta } from '@/compartido/contrato/cuentas';

const URL_LOGOS = 'https://gestopago.portalventas.net/sistema/images/gestopago/servicios';

/** Servicio del catálogo como lo entrega el BFF; por omisión, una recarga de Telcel con tres montos. */
export function servicio(cambios: Partial<Servicio> = {}): Servicio {
  const idServicio = cambios.idServicio ?? 133;
  return {
    idServicio,
    servicio: 'Telcel',
    grupo: 'RECARGAS',
    grupoNombre: 'Recargas',
    urlLogo: `${URL_LOGOS}/${idServicio}.png`,
    tipoFront: 1,
    tipoReferencia: 'a',
    datoPago: 'TELEFONO',
    legend: null,
    descripcion: 'Recargas. Montos fijos. Necesitas el número celular a 10 dígitos.',
    disponible: true,
    montoDesde: 20,
    comision: null,
    cantidadProductos: 3,
    productos: [
      { idProducto: 1, nombreProducto: 'Telcel $20', precio: 20 },
      { idProducto: 2, nombreProducto: 'Telcel $50', precio: 50 },
      { idProducto: 3, nombreProducto: 'Paquete 3GB 30 días', precio: 100 },
    ],
    ...cambios,
  };
}

export const TELCEL = servicio();

export const CFE = servicio({
  idServicio: 166,
  servicio: 'CFE',
  grupo: 'SERVICIOS',
  grupoNombre: 'Servicios',
  tipoFront: 2,
  tipoReferencia: 'b',
  datoPago: 'REFERENCIA',
  legend: 'Conserva tu comprobante para cualquier aclaracion',
  descripcion: 'Servicios. Pago de servicio con comisión. Necesitas la referencia de tu recibo.',
  montoDesde: null,
  comision: 12,
  cantidadProductos: 1,
  productos: [{ idProducto: 10, nombreProducto: 'CFE', precio: 12 }],
});

export const REGALO = servicio({
  idServicio: 700,
  servicio: 'Tarjeta de regalo',
  grupo: 'TARJETAS',
  grupoNombre: 'Tarjetas y entretenimiento',
  tipoReferencia: null,
  datoPago: 'NINGUNO',
  descripcion: 'Tarjetas y entretenimiento. Monto fijo. Recibes tu código en el comprobante.',
  montoDesde: 200,
  cantidadProductos: 1,
  productos: [{ idProducto: 20, nombreProducto: 'Tarjeta de regalo $200', precio: 200 }],
});

export const CONSULTA = servicio({
  idServicio: 300,
  servicio: 'Consulta de saldo',
  grupo: 'SERVICIOS',
  grupoNombre: 'Servicios',
  tipoFront: 4,
  tipoReferencia: 'c',
  datoPago: 'NINGUNO',
  descripcion: 'Servicios. No disponible por ahora.',
  disponible: false,
  montoDesde: null,
  cantidadProductos: 1,
  productos: [{ idProducto: 30, nombreProducto: 'Consulta', precio: 0 }],
});

export const TESORERIA = servicio({
  idServicio: 931,
  servicio: 'Tesorería CDMX',
  grupo: 'GOBIERNO',
  grupoNombre: 'Gobierno',
  tipoFront: 2,
  tipoReferencia: 'bc',
  datoPago: 'REFERENCIA',
  descripcion: 'Gobierno. Pago de servicio con comisión. Necesitas la referencia de tu recibo.',
  montoDesde: null,
  comision: 0,
  cantidadProductos: 2,
  productos: [
    { idProducto: 40, nombreProducto: 'Predial', precio: 0 },
    { idProducto: 41, nombreProducto: 'Tenencia', precio: 0 },
  ],
});

export function pagina<T>(contenido: T[], cambios: Partial<Pagina<T>> = {}): Pagina<T> {
  return {
    contenido,
    pagina: 0,
    tamanio: 20,
    totalElementos: contenido.length,
    totalPaginas: 1,
    ...cambios,
  };
}

export function cuenta(cambios: Partial<Cuenta> = {}): Cuenta {
  return {
    id: 1,
    numeroCuenta: '1234564821',
    clienteId: 7,
    saldo: 1250,
    estatus: 'ACTIVA',
    fechaApertura: '2026-12-01T10:00:00Z',
    fechaActualizacion: null,
    ...cambios,
  };
}
