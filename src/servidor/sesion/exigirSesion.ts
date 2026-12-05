import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Rol } from '@/compartido/contrato/autenticacion';
import { destinoPorRol } from '@/compartido/zonas';
import { abrirSesion, COOKIE_SESION, type DatosSesion } from './cookies';

/**
 * Para los layouts con sesión: devuelve la sesión de la cookie o redirige. proxy.ts ya filtra por zona; esto
 * repite la revisión en el render para que una página nunca se pinte sin sesión. No llama a Spring: si la sesión
 * se cerró allá, el latido lo detecta. Quien la use no debe pasar el JWT a componentes de cliente.
 */
export async function exigirSesion(rol?: Rol): Promise<DatosSesion> {
  const almacen = await cookies();
  const sesion = await abrirSesion(almacen.get(COOKIE_SESION)?.value);
  if (!sesion) {
    redirect('/ingresar');
  }
  if (rol && sesion.rol !== rol) {
    redirect(destinoPorRol(sesion.rol));
  }
  return sesion;
}
