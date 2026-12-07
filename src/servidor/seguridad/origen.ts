import 'server-only';
import type { NextRequest } from 'next/server';
import type { ErrorApiCuerpo } from '@/compartido/contrato/comun';

const RECHAZO: ErrorApiCuerpo = {
  tipo: 'ORIGEN_NO_PERMITIDO',
  mensaje: 'La solicitud no viene de esta aplicación.',
  errores: [],
};

function hostDeOrigen(origen: string): string | null {
  try {
    return new URL(origen).host;
  } catch {
    return null;
  }
}

/**
 * Defensa CSRF del BFF (además de SameSite=Strict): exige el encabezado propio X-Ventanilla, que un
 * formulario de otro sitio no puede enviar, y que Origin coincida con el host público.
 * Devuelve null si la petición está permitida.
 */
export function verificarOrigen(req: NextRequest): ErrorApiCuerpo | null {
  if (req.headers.get('x-ventanilla') !== '1') {
    return RECHAZO;
  }
  const sitio = req.headers.get('sec-fetch-site');
  if (sitio !== null && sitio !== 'same-origin') {
    return RECHAZO;
  }
  const origen = req.headers.get('origin');
  if (!origen) {
    return RECHAZO;
  }
  // Detrás del proxy de Railway, Host es el del contenedor y X-Forwarded-Host el público. Con varios proxies es una
  // lista y el primero es el host que pidió el navegador.
  const reenviado = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = reenviado || req.headers.get('host');
  if (!host || hostDeOrigen(origen) !== host) {
    return RECHAZO;
  }
  return null;
}
