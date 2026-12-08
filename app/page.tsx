import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { destinoPorRol } from '@/compartido/zonas';
import { abrirSesion, COOKIE_SESION } from '@/servidor/sesion/cookies';

/** La raíz no tiene contenido: lleva al inicio del rol si hay sesión y, si no, a /ingresar. */
export default async function Inicio() {
  const sesion = await abrirSesion((await cookies()).get(COOKIE_SESION)?.value);
  redirect(sesion ? destinoPorRol(sesion.rol) : '/ingresar');
}
