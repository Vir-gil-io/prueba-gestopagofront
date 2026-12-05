import type { Pago } from '@/compartido/contrato/pagos';
import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { formatearMonto } from '@/compartido/formato/montos';
import { formatearTelefono } from '@/compartido/formato/telefono';
import type { SeleccionCompra } from '../catalogo/seleccion';

export interface FilaDatos {
  etiqueta: string;
  valor: string;
  /** Importes, referencia, autorización y PIN se muestran con la tipografía de datos. */
  datos?: boolean;
}

/**
 * Filas del comprobante de un pago. La referencia o el teléfono completos solo aparecen en el comprobante del dueño
 * (`referenciaCompleta`); en listas, solo los últimos 4. PIN e instrucciones, solo si el pago los trae.
 */
export function filasComprobante(pago: Pago, opciones: { referenciaCompleta: boolean }): FilaDatos[] {
  const filas: FilaDatos[] = [
    { etiqueta: 'Fecha y hora', valor: formatearFechaHora(pago.fechaCreacion) },
    { etiqueta: 'Servicio', valor: pago.servicio ?? `Servicio ${pago.idServicio}` },
  ];
  if (pago.producto) {
    filas.push({ etiqueta: 'Producto', valor: pago.producto });
  }
  if (pago.telefono) {
    const valor = opciones.referenciaCompleta ? formatearTelefono(pago.telefono) : enmascararFinal(pago.telefono);
    filas.push({ etiqueta: 'Teléfono', valor, datos: true });
  } else if (pago.referencia) {
    const valor = opciones.referenciaCompleta ? pago.referencia : enmascararFinal(pago.referencia);
    filas.push({ etiqueta: 'Referencia', valor, datos: true });
  }
  filas.push({ etiqueta: 'Monto', valor: formatearMonto(pago.monto), datos: true });
  if (pago.comision != null) {
    filas.push({ etiqueta: 'Comisión', valor: formatearMonto(pago.comision), datos: true });
  }
  filas.push({ etiqueta: 'Total', valor: formatearMonto(pago.total), datos: true });
  if (pago.numeroAutorizacion) {
    filas.push({ etiqueta: 'Autorización', valor: pago.numeroAutorizacion, datos: true });
  }
  filas.push(
    { etiqueta: 'Folio', valor: String(pago.id), datos: true },
    { etiqueta: 'Cuenta', valor: enmascararFinal(pago.numeroCuenta) },
  );
  if (pago.pin) {
    filas.push({ etiqueta: 'PIN', valor: pago.pin, datos: true });
  }
  if (pago.instrucciones) {
    filas.push({ etiqueta: 'Instrucciones', valor: pago.instrucciones });
  }
  return filas;
}

/**
 * Lo que se va a pagar (o se intentó pagar), sin el nombre del servicio: la confirmación lo muestra en su
 * encabezado. El dato capturado va completo porque solo lo ve su dueño.
 */
export function filasSeleccion(seleccion: SeleccionCompra): FilaDatos[] {
  const pagoServicio = seleccion.tipoFront === 2;
  const filas: FilaDatos[] = [{ etiqueta: pagoServicio ? 'Concepto' : 'Producto', valor: seleccion.producto }];
  if (seleccion.telefono) {
    filas.push({ etiqueta: 'Teléfono', valor: formatearTelefono(seleccion.telefono), datos: true });
  } else if (seleccion.referencia) {
    filas.push({ etiqueta: 'Referencia', valor: seleccion.referencia, datos: true });
  }
  filas.push({ etiqueta: 'Monto', valor: formatearMonto(seleccion.monto), datos: true });
  if (pagoServicio || seleccion.comision > 0) {
    filas.push({ etiqueta: 'Comisión', valor: formatearMonto(seleccion.comision), datos: true });
  }
  filas.push({ etiqueta: 'Total', valor: formatearMonto(seleccion.total), datos: true });
  return filas;
}
