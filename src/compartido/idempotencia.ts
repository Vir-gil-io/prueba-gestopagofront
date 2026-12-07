import { almacenSesion } from './almacenSesion';

/**
 * Claves de idempotencia por operación ("compra", "abono"). La clave queda ligada a la firma de los datos: la misma
 * firma reutiliza la clave (una recarga de la página no crea otra operación) y una firma distinta genera otra.
 * Vive en sessionStorage, así que dura lo que la pestaña. `enCurso` marca que ya se envió y aún no hay resultado:
 * quien la encuentre así debe verificar antes de enviar.
 *
 * `enCurso` solo vale durante VIGENCIA_EN_CURSO_MS desde el envío: es lo que dura una recarga a media operación. Si
 * la persona salió con la navegación de la app (sin recargar) y vuelve más tarde con los mismos datos, es otra
 * operación y lleva otra clave; un duplicado accidental lo sigue frenando Spring (15 min las recargas y 24 h los
 * pagos de servicio con los mismos datos).
 */
interface RegistroClave {
  firma: string;
  clave: string;
  enCurso: boolean;
  /** Cuándo se marcó en curso; null en registros anteriores a este campo, que se tratan como vigentes. */
  enviadoEn: number | null;
}

export const VIGENCIA_EN_CURSO_MS = 5 * 60_000;

const PREFIJO = 'ventanilla:idempotencia:';

function leer(espacio: string, almacen: Storage | null): RegistroClave | null {
  try {
    const texto = almacen?.getItem(PREFIJO + espacio);
    if (!texto) {
      return null;
    }
    const registro = JSON.parse(texto) as Partial<RegistroClave>;
    return typeof registro.firma === 'string' && typeof registro.clave === 'string'
      ? {
          firma: registro.firma,
          clave: registro.clave,
          enCurso: registro.enCurso === true,
          enviadoEn: typeof registro.enviadoEn === 'number' ? registro.enviadoEn : null,
        }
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

function retomable(registro: RegistroClave, ahora: number): boolean {
  return !registro.enCurso || registro.enviadoEn === null || ahora - registro.enviadoEn <= VIGENCIA_EN_CURSO_MS;
}

export function claveVigente(
  espacio: string,
  firma: string,
  almacen: Storage | null = almacenSesion(),
  ahora: number = Date.now(),
): { clave: string; enCurso: boolean } {
  const registro = leer(espacio, almacen);
  if (registro?.firma === firma && retomable(registro, ahora)) {
    return { clave: registro.clave, enCurso: registro.enCurso };
  }
  const nuevo: RegistroClave = { firma, clave: crypto.randomUUID(), enCurso: false, enviadoEn: null };
  escribir(espacio, nuevo, almacen);
  return { clave: nuevo.clave, enCurso: false };
}

export function marcarEnCurso(
  espacio: string,
  almacen: Storage | null = almacenSesion(),
  ahora: number = Date.now(),
): void {
  const registro = leer(espacio, almacen);
  if (registro) {
    escribir(espacio, { ...registro, enCurso: true, enviadoEn: ahora }, almacen);
  }
}

export function descartarClave(espacio: string, almacen: Storage | null = almacenSesion()): void {
  try {
    almacen?.removeItem(PREFIJO + espacio);
  } catch {
    // Nada que borrar.
  }
}
