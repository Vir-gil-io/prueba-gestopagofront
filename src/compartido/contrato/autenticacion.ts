import { z } from 'zod';
import { esquemaSesion, fechaOpcional, type Sesion } from './comun';

export { esquemaSesion, type Sesion };

export const esquemaRol = z.enum(['CLIENTE', 'EJECUTIVO']);
export type Rol = z.infer<typeof esquemaRol>;

export const esquemaMetodo = z.enum(['CORREO', 'TOTP', 'RECUPERACION']);
export type MetodoSegundoFactor = z.infer<typeof esquemaMetodo>;

/** Lo que devuelve /auth/login: el desafío que completa el segundo factor. */
export const esquemaDesafio = z.object({
  desafio: z.string(),
  metodos: z.array(esquemaMetodo),
  expiraEn: z.number(),
  correoEnmascarado: z.string(),
});
export type Desafio = z.infer<typeof esquemaDesafio>;

export const esquemaEnvioCodigo = z.object({
  reenviarEnSegundos: z.number(),
  expiraEn: z.number(),
  correoEnmascarado: z.string(),
});
export type EnvioCodigo = z.infer<typeof esquemaEnvioCodigo>;

/** Respuesta a "Olvidé mi contraseña": la misma para cualquier correo, registrado o no. */
export const esquemaRecuperacionSolicitada = z.object({
  reenviarEnSegundos: z.number(),
  expiraEn: z.number(),
});
export type RecuperacionSolicitada = z.infer<typeof esquemaRecuperacionSolicitada>;

export const esquemaUsuario = z.object({
  id: z.number(),
  clienteId: z.number().nullish(),
  rol: esquemaRol,
  correo: z.string(),
  activo: z.boolean(),
  ultimoAcceso: fechaOpcional,
});
export type Usuario = z.infer<typeof esquemaUsuario>;

/** Llave del dispositivo recordado: el BFF la guarda en una cookie y nunca llega al navegador. */
export const esquemaDispositivoRecordado = z.object({
  llave: z.string().min(1),
  venceEn: z.number(),
});

export const esquemaLoginRespuesta = z.object({
  token: z.string(),
  tipo: z.string(),
  expiraEn: z.number(),
  usuario: esquemaUsuario,
  sesion: esquemaSesion,
  dispositivo: esquemaDispositivoRecordado.nullish(),
});
export type LoginRespuesta = z.infer<typeof esquemaLoginRespuesta>;

/** Sesión que muestra la web: la de Spring más si la app autenticadora está activa (dato de la cookie). */
export type SesionConTotp = Sesion & { totpActivo: boolean };

/** Respuesta del BFF a /api/auth/login: el desafío queda en una cookie; el navegador solo ve los métodos. */
export interface RespuestaInicio {
  metodos: MetodoSegundoFactor[];
  expiraEn: number;
  correoEnmascarado: string;
}

/** Respuesta del BFF al completar el segundo factor o reemplazar la sesión. */
export interface RespuestaAcceso {
  rol: Rol;
  nombre: string;
  destino: '/catalogo' | '/ejecutivo/clientes';
}

/** /api/auth/login pide el segundo factor o, si este dispositivo está recordado, entra directo. */
export type RespuestaLogin = RespuestaInicio | RespuestaAcceso;

export function esAcceso(respuesta: RespuestaLogin): respuesta is RespuestaAcceso {
  return 'destino' in respuesta;
}
