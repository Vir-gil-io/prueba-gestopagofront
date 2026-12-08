import { useSyncExternalStore } from 'react';

/**
 * sessionStorage vive solo en esta pestaña y se borra al cerrarla. En el servidor no existe y algunos navegadores
 * lo bloquean (modo privado estricto): en esos casos se sigue sin recordar nada.
 */
export function almacenSesion(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function leerDeSesion(clave: string): string | null {
  try {
    return almacenSesion()?.getItem(clave) ?? null;
  } catch {
    return null;
  }
}

/** Devuelve si quedó guardado. Sin espacio o bloqueado no lanza: quien llama decide si tiene otro respaldo. */
export function escribirEnSesion(clave: string, valor: string): boolean {
  try {
    const almacen = almacenSesion();
    almacen?.setItem(clave, valor);
    return almacen !== null;
  } catch {
    return false;
  }
}

export function borrarDeSesion(clave: string): void {
  try {
    almacenSesion()?.removeItem(clave);
  } catch {
    // Nada que borrar.
  }
}

const sinSuscripcion = () => () => {};

/**
 * El texto guardado en `clave`, releído en cada render. `undefined` mientras se hidrata (el servidor no ve
 * sessionStorage), así el primer render coincide con el HTML del servidor.
 */
export function useTextoDeSesion(clave: string): string | null | undefined {
  return useSyncExternalStore<string | null | undefined>(
    sinSuscripcion,
    () => leerDeSesion(clave),
    () => undefined,
  );
}
