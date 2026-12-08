import { z } from 'zod';
import type { Producto, Servicio } from '@/compartido/contrato/catalogo';
import { formatearMonto, sumarMontos } from '@/compartido/formato/montos';
import { DIEZ_DIGITOS } from '@/compartido/validacion/reglas';
import type { SeleccionCompra } from '../seleccion';

/** Lo que captura el formulario: todo texto, como llega de los controles. */
export interface ValoresCompra {
  idProducto: string;
  monto: string;
  telefono: string;
  referencia: string;
}

export interface DatosCompra {
  idProducto: number;
  /** Solo en pago de servicio (tipoFront 2); en monto fijo el monto es el precio del producto. */
  monto: number | null;
  telefono: string | null;
  referencia: string | null;
}

export const MENSAJES_COMPRA = {
  monto: 'Elige un monto.',
  concepto: 'Elige qué vas a pagar.',
  montoVacio: 'Escribe el monto a pagar.',
  montoInvalido: 'Escribe un monto mayor a cero con hasta dos decimales, por ejemplo 250.50.',
  telefono: 'Escribe los 10 dígitos del número.',
  referenciaVacia: 'Escribe la referencia.',
  referenciaInvalida: 'Usa solo letras y números, hasta 100.',
} as const;

/** Hasta 10 enteros y 2 decimales, como el resto de los importes del backend. */
const IMPORTE = /^\d{1,10}(\.\d{1,2})?$/;
/** La regla de Spring para la referencia de pago. */
const REFERENCIA = /^[A-Za-z0-9]{1,100}$/;

/** "$1,250.50" o "1 250.50" → "1250.50". */
function limpiarImporte(texto: string): string {
  return texto.replace(/[\s,$]/g, '');
}

/** Los recibos suelen separar la referencia con espacios o guiones; Spring solo acepta letras y números. */
export function limpiarReferencia(texto: string): string {
  return texto.replace(/[\s-]/g, '');
}

/** El formulario cambia según el servicio: monto fijo o pago de servicio, y qué dato pide. */
export function esquemaCompra(servicio: Servicio): z.ZodType<DatosCompra, ValoresCompra> {
  const pagoServicio = servicio.tipoFront === 2;
  return z.object({
    idProducto: z
      .string()
      .min(1, pagoServicio ? MENSAJES_COMPRA.concepto : MENSAJES_COMPRA.monto)
      .transform(Number),
    monto: pagoServicio
      ? z
          .string()
          .transform(limpiarImporte)
          .pipe(
            z
              .string()
              .min(1, MENSAJES_COMPRA.montoVacio)
              .refine((valor) => IMPORTE.test(valor) && Number(valor) > 0, MENSAJES_COMPRA.montoInvalido)
              .transform(Number),
          )
      : z.string().transform(() => null),
    telefono:
      servicio.datoPago === 'TELEFONO'
        ? z.string().regex(DIEZ_DIGITOS, MENSAJES_COMPRA.telefono)
        : z.string().transform(() => null),
    referencia:
      servicio.datoPago === 'REFERENCIA'
        ? z
            .string()
            .transform(limpiarReferencia)
            .pipe(
              z
                .string()
                .min(1, MENSAJES_COMPRA.referenciaVacia)
                .regex(REFERENCIA, MENSAJES_COMPRA.referenciaInvalida),
            )
        : z.string().transform(() => null),
  });
}

/** Con un solo producto ya queda elegido; si se regresa de la confirmación, se recupera lo capturado. */
export function valoresIniciales(servicio: Servicio, guardada: SeleccionCompra | null): ValoresCompra {
  if (guardada?.idServicio === servicio.idServicio) {
    return {
      idProducto: String(guardada.idProducto),
      monto: servicio.tipoFront === 2 ? String(guardada.monto) : '',
      telefono: guardada.telefono ?? '',
      referencia: guardada.referencia ?? '',
    };
  }
  const unico = servicio.productos.length === 1 ? servicio.productos[0] : undefined;
  return { idProducto: unico ? String(unico.idProducto) : '', monto: '', telefono: '', referencia: '' };
}

export function nombreDeProducto(servicio: Servicio, producto: Producto): string {
  return producto.nombreProducto?.trim() || `${servicio.servicio} ${formatearMonto(producto.precio)}`;
}

/**
 * Importes de la compra. En monto fijo el precio es el monto y no hay comisión; en pago de servicio el precio
 * del producto es la comisión (así lo cobra Spring, que vuelve a calcularlo con su catálogo).
 */
export function importes(servicio: Servicio, producto: Producto, montoCapturado: number | null) {
  const pagoServicio = servicio.tipoFront === 2;
  const monto = pagoServicio ? (montoCapturado ?? 0) : producto.precio;
  const comision = pagoServicio ? producto.precio : 0;
  return { monto, comision, total: sumarMontos(monto, comision) };
}

/** `null` si el producto ya no existe en el servicio (el catálogo cambió entre la carga y el envío). */
export function aSeleccion(servicio: Servicio, datos: DatosCompra): SeleccionCompra | null {
  const producto = servicio.productos.find((candidato) => candidato.idProducto === datos.idProducto);
  if (!producto || (servicio.tipoFront !== 1 && servicio.tipoFront !== 2)) {
    return null;
  }
  return {
    idServicio: servicio.idServicio,
    servicio: servicio.servicio,
    urlLogo: servicio.urlLogo,
    idProducto: producto.idProducto,
    producto: nombreDeProducto(servicio, producto),
    tipoFront: servicio.tipoFront,
    datoPago: servicio.datoPago,
    ...importes(servicio, producto, datos.monto),
    referencia: datos.referencia,
    telefono: datos.telefono,
  };
}
