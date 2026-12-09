import type {
  EnvioCodigo,
  MetodoSegundoFactor,
  RecuperacionSolicitada,
  RespuestaAcceso,
  RespuestaLogin,
} from '@/compartido/contrato/autenticacion';
import { pedir } from '@/compartido/http/api';

/** Pide el segundo factor o, si este navegador está recordado, entra directo. */
export function iniciarSesion(datos: { correo: string; password: string }): Promise<RespuestaLogin> {
  return pedir<RespuestaLogin>('/api/auth/login', datos);
}

export function enviarCodigoCorreo(): Promise<EnvioCodigo> {
  return pedir<EnvioCodigo>('/api/auth/codigo-correo');
}

export function verificarSegundoFactor(datos: {
  metodo: MetodoSegundoFactor;
  codigo: string;
  recordarDispositivo: boolean;
}): Promise<RespuestaAcceso> {
  return pedir<RespuestaAcceso>('/api/auth/segundo-factor', datos);
}

export function reemplazarSesion(): Promise<RespuestaAcceso> {
  return pedir<RespuestaAcceso>('/api/auth/sesion/reemplazo');
}

export function cerrarSesion(): Promise<Record<string, never>> {
  return pedir<Record<string, never>>('/api/auth/sesion/cierre');
}

export function solicitarRestablecimiento(datos: { correo: string }): Promise<RecuperacionSolicitada> {
  return pedir<RecuperacionSolicitada>('/api/auth/contrasena/recuperacion', datos);
}

export function restablecerContrasena(datos: { correo: string; codigo: string; nueva: string }): Promise<unknown> {
  return pedir<unknown>('/api/auth/contrasena/restablecimiento', datos);
}
