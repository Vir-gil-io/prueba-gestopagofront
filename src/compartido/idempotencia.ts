import { almacenSesion } from './almacenSesion';

/**
 * Claves de idempotencia por operación ("compra", "abono"). La clave queda ligada a la firma de los datos: la misma
 * firma reutiliza la clave (una recarga de la página no crea otra operación) y una firma distinta genera otra.
 * Vive en sessionStorage, así que dura lo que la pestaña. `enCurso` marca que ya se envió y aún no hay resultado:
 * quien la encuentre así debe verificar antes de enviar.
 */
interface RegistroClave {
  firma: string;
  clave: string;
  enCurso: boolean;
}

const PREFIJO = 'ventanilla:idempotencia:';

function leer(espacio: string, almacen: Storage | null): RegistroClave | null {
  try {
    const texto = almacen?.getItem(PREFIJO + espacio);
    if (!texto) {
      return null;
    }
    const registro = JSON.parse(texto) as Partial<RegistroClave>;
    return typeof registro.firma === 'string' && typeof registro.clave === 'string'
      ? { firma: registro.firma, clave: registro.clave, enCurso: registro.enCurso === true }
      : null;
  } catch {
    return null;
  }
}

function escribir(espacio: string, registro: RegistroClave, almacen: Storage | null): void {
  try {
    almacen?.setItem(PREFIJO + espacio, JSON.stringify(registro));
  } catch {
    // Sin almacén la clave vale solo para esta vista; el servidor sigue impidiendo el duplicado por la clave.
  }
}

export function claveVigente(
  espacio: string,
  firma: string,
  almacen: Storage | null = almacenSesion(),
): { clave: string; enCurso: boolean } {
  const registro = leer(espacio, almacen);
  if (registro?.firma === firma) {
    return { clave: registro.clave, enCurso: registro.enCurso };
  }
  const nuevo: RegistroClave = { firma, clave: crypto.randomUUID(), enCurso: false };
  escribir(espacio, nuevo, almacen);
  return { clave: nuevo.clave, enCurso: false };
}

export function marcarEnCurso(espacio: string, almacen: Storage | null = almacenSesion()): void {
  const registro = leer(espacio, almacen);
  if (registro) {
    escribir(espacio, { ...registro, enCurso: true }, almacen);
  }
}

export function descartarClave(espacio: string, almacen: Storage | null = almacenSesion()): void {
  try {
    almacen?.removeItem(PREFIJO + espacio);
  } catch {
    // Nada que borrar.
  }
}
