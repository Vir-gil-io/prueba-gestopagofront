import type { Rol } from '@/compartido/contrato/autenticacion';
import { destinoPorRol, permitidaPara } from '@/compartido/zonas';

const ORIGEN_INTERNO = 'https://ventanilla.invalid';

/**
 * A dónde ir tras el ingreso. `siguiente` llega en la URL, así que solo se acepta una ruta interna de una zona
 * a la que entra el rol; cualquier otra cosa (otro sitio, `//`, `\`, otra zona) lleva al inicio del rol.
 */
export function destinoSeguro(siguiente: string | null, rol: Rol): string {
  const inicio = destinoPorRol(rol);
  if (!siguiente?.startsWith('/') || siguiente.startsWith('//') || siguiente.includes('\\')) {
    return inicio;
  }
  let url: URL;
  try {
    url = new URL(siguiente, ORIGEN_INTERNO);
  } catch {
    return inicio;
  }
  if (url.origin !== ORIGEN_INTERNO || !permitidaPara(url.pathname, rol)) {
    return inicio;
  }
  return `${url.pathname}${url.search}`;
}
