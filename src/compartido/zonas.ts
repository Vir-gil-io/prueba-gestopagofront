import type { Rol } from '@/compartido/contrato/autenticacion';

/** Zonas con sesión y qué rol entra a cada una. Las usan proxy.ts y el destino tras el ingreso. */
export interface Zona {
  prefijo: string;
  rol: Rol | 'CUALQUIERA';
}

export const ZONAS_PROTEGIDAS: readonly Zona[] = Object.freeze([
  { prefijo: '/catalogo', rol: 'CLIENTE' },
  { prefijo: '/compra', rol: 'CLIENTE' },
  { prefijo: '/historial', rol: 'CLIENTE' },
  { prefijo: '/ejecutivo', rol: 'EJECUTIVO' },
  { prefijo: '/seguridad', rol: 'CUALQUIERA' },
]);

/** Pantallas de entrada: con sesión no tienen sentido y se redirige al inicio del rol. */
export const ENTRADAS: readonly string[] = Object.freeze(['/ingresar', '/registro']);

export function dentroDe(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

export function zonaDe(pathname: string): Zona | undefined {
  return ZONAS_PROTEGIDAS.find((zona) => dentroDe(pathname, zona.prefijo));
}

/** Si `pathname` está en una zona a la que entra `rol`. */
export function permitidaPara(pathname: string, rol: Rol): boolean {
  const zona = zonaDe(pathname);
  return zona !== undefined && (zona.rol === 'CUALQUIERA' || zona.rol === rol);
}

export function destinoPorRol(rol: Rol): '/catalogo' | '/ejecutivo/clientes' {
  return rol === 'EJECUTIVO' ? '/ejecutivo/clientes' : '/catalogo';
}
