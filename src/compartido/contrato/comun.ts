import { z } from 'zod';

/** Sesión activa en el servidor (Spring la devuelve en el login, el latido y el 409 SESION_ACTIVA). */
export interface Sesion {
  plataforma: 'WEB' | 'MOVIL';
  /** Null si el inicio de sesión no lo mandó (Postman, Swagger o un cliente sin nombre de dispositivo). */
  dispositivo: string | null;
  inicio: string;
  ultimoUso: string;
  expiraMaximo: string;
}

export const esquemaSesion: z.ZodType<Sesion> = z.object({
  plataforma: z.enum(['WEB', 'MOVIL']),
  dispositivo: z
    .string()
    .nullish()
    .transform((valor) => valor ?? null),
  inicio: z.string(),
  ultimoUso: z.string(),
  expiraMaximo: z.string(),
});

export interface ErrorCampo {
  campo: string;
  mensaje: string;
}

export interface ErrorApiCuerpo {
  tipo: string;
  mensaje: string;
  errores: ErrorCampo[];
  sesionActiva?: Sesion;
}

/** Cuerpo de error de Spring ({ codigo: 1, mensaje, tipo, errores?, sesionActiva? }). */
export const esquemaErrorApi = z
  .object({
    tipo: z.string(),
    mensaje: z.string(),
    errores: z
      .array(z.object({ campo: z.string().nullish(), mensaje: z.string() }))
      .nullish(),
    sesionActiva: esquemaSesion.nullish(),
  })
  .transform((cuerpo): ErrorApiCuerpo => {
    const errores = (cuerpo.errores ?? []).map((error) => ({ campo: error.campo ?? '', mensaje: error.mensaje }));
    return cuerpo.sesionActiva
      ? { tipo: cuerpo.tipo, mensaje: cuerpo.mensaje, errores, sesionActiva: cuerpo.sesionActiva }
      : { tipo: cuerpo.tipo, mensaje: cuerpo.mensaje, errores };
  });

export interface Pagina<T> {
  contenido: T[];
  pagina: number;
  tamanio: number;
  totalElementos: number;
  totalPaginas: number;
}

export function esquemaPagina<T extends z.ZodType>(item: T): z.ZodType<Pagina<z.infer<T>>> {
  return z.object({
    contenido: z.array(item),
    pagina: z.number().int(),
    tamanio: z.number().int(),
    totalElementos: z.number().int(),
    totalPaginas: z.number().int(),
  }) as unknown as z.ZodType<Pagina<z.infer<T>>>;
}

/** Fechas ISO 8601 que Spring envía como texto. */
export const fecha = z.string();
export const fechaOpcional = z.string().nullish();
