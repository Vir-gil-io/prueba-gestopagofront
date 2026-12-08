import { z } from 'zod';

export const esquemaGrupo = z.enum(['RECARGAS', 'SERVICIOS', 'TARJETAS', 'AUTOPISTAS', 'GOBIERNO', 'FINANCIEROS']);
export type Grupo = z.infer<typeof esquemaGrupo>;

export const esquemaDatoPago = z.enum(['TELEFONO', 'REFERENCIA', 'NINGUNO']);
export type DatoPago = z.infer<typeof esquemaDatoPago>;

export const esquemaProducto = z.object({
  idProducto: z.number(),
  nombreProducto: z.string().nullish(),
  precio: z.number(),
});
export type Producto = z.infer<typeof esquemaProducto>;

export const esquemaServicio = z.object({
  idServicio: z.number(),
  // El catálogo del proveedor puede traer un servicio sin nombre: no debe romper toda la página.
  servicio: z
    .string()
    .nullish()
    .transform((valor) => valor ?? `Servicio sin nombre`),
  grupo: esquemaGrupo,
  grupoNombre: z.string(),
  urlLogo: z.string(),
  tipoFront: z.number().nullish(),
  tipoReferencia: z.string().nullish(),
  datoPago: esquemaDatoPago,
  legend: z.string().nullish(),
  descripcion: z.string(),
  disponible: z.boolean(),
  montoDesde: z.number().nullish(),
  comision: z.number().nullish(),
  cantidadProductos: z.number(),
  productos: z.array(esquemaProducto),
});
export type Servicio = z.infer<typeof esquemaServicio>;
