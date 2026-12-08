import { z } from 'zod';
import { fecha, fechaOpcional } from './comun';

export const esquemaSexo = z.enum(['H', 'M', 'X']);
export const esquemaEstadoCivil = z.enum(['SOLTERO', 'CASADO', 'DIVORCIADO', 'VIUDO', 'UNION_LIBRE', 'SEPARADO']);

export const esquemaCliente = z.object({
  id: z.number(),
  datosPersonales: z.object({
    nombre: z.string(),
    segundoNombre: z.string().nullish(),
    apellidoPaterno: z.string(),
    apellidoMaterno: z.string().nullish(),
    fechaNacimiento: z.string(),
    curp: z.string(),
    rfc: z.string(),
    sexo: esquemaSexo,
    nacionalidad: z.string().nullish(),
    estadoCivil: esquemaEstadoCivil.nullish(),
  }),
  contacto: z.object({
    correo: z.string(),
    telefonoMovil: z.string(),
    telefonoAlternativo: z.string().nullish(),
  }),
  domicilio: z
    .object({
      calle: z.string(),
      numeroExterior: z.string(),
      numeroInterior: z.string().nullish(),
      colonia: z.string(),
      municipio: z.string(),
      estado: z.string(),
      codigoPostal: z.string(),
      pais: z.string(),
    })
    .nullish(),
  informacionLaboral: z
    .object({
      ocupacion: z.string(),
      empresa: z.string(),
      ingresoMensual: z.number(),
    })
    .nullish(),
  activo: z.boolean(),
  fechaRegistro: fecha,
  fechaBaja: fechaOpcional,
});
export type Cliente = z.infer<typeof esquemaCliente>;

export const esquemaPais = z.object({ codigo: z.string(), nombre: z.string() });
export type Pais = z.infer<typeof esquemaPais>;

export const esquemaEstado = z.object({ clave: z.string(), nombre: z.string(), codigoCurp: z.string() });
export type Estado = z.infer<typeof esquemaEstado>;

export const esquemaCodigoPostal = z.object({
  codigoPostal: z.string(),
  estado: z.string(),
  municipio: z.string(),
  ciudad: z.string().nullish(),
  asentamientos: z.array(z.object({ nombre: z.string(), tipo: z.string().nullish() })),
});
export type CodigoPostal = z.infer<typeof esquemaCodigoPostal>;

export type Sexo = z.infer<typeof esquemaSexo>;
export type EstadoCivil = z.infer<typeof esquemaEstadoCivil>;

/** Cuerpo de `POST /clientes`: misma forma que `RegistroClienteRequest` del backend. */
export interface RegistroCliente {
  datosPersonales: {
    nombre: string;
    segundoNombre: string | null;
    apellidoPaterno: string;
    apellidoMaterno: string;
    fechaNacimiento: string;
    curp: string;
    rfc: string;
    sexo: Sexo;
    nacionalidad: string;
    estadoCivil: EstadoCivil;
  };
  contacto: { correo: string; telefonoMovil: string; telefonoAlternativo: string | null };
  domicilio: {
    calle: string;
    numeroExterior: string;
    numeroInterior: string | null;
    colonia: string;
    municipio: string;
    estado: string;
    codigoPostal: string;
    pais: string;
  };
  informacionLaboral: { ocupacion: string; empresa: string; ingresoMensual: number };
  password: string;
}
