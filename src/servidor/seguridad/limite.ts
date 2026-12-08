import 'server-only';
import type { NextRequest } from 'next/server';

export const LIMITE_POR_MINUTO = 20;
export const VENTANA_MS = 60_000;

/** Marcas de tiempo por IP. En memoria: basta para una sola instancia (Railway); se documenta el límite. */
const solicitudes = new Map<string, number[]>();

/**
 * IP del cliente.
 * - En Railway manda X-Real-IP, que pone su proxy de entrada. Se reconoce por RAILWAY_ENVIRONMENT_ID, que Railway
 *   inyecta en cada despliegue (la guía de despliegue trae la prueba de que su proxy lo sobrescribe).
 * - Fuera de Railway nadie garantiza X-Real-IP y no se cree. Se usa la última IP de X-Forwarded-For: la agrega el
 *   proxy propio, y las anteriores las pudo escribir quien llama. En local y en las pruebas funcionales no hay proxy
 *   y es la única.
 */
function ipDe(req: NextRequest): string {
  const real = process.env.RAILWAY_ENVIRONMENT_ID ? req.headers.get('x-real-ip')?.trim() : undefined;
  const ultima = req.headers.get('x-forwarded-for')?.split(',').pop()?.trim();
  return real || ultima || 'desconocida';
}

/** Ventana deslizante: como máximo `limite` solicitudes por IP en los últimos `ventanaMs`. */
export function limitarPorIp(
  req: NextRequest,
  limite = LIMITE_POR_MINUTO,
  ventanaMs = VENTANA_MS,
): { permitido: true } | { permitido: false; reintentarEnSegundos: number } {
  const ahora = Date.now();
  const ip = ipDe(req);
  const recientes = (solicitudes.get(ip) ?? []).filter((marca) => ahora - marca < ventanaMs);
  if (recientes.length >= limite) {
    solicitudes.set(ip, recientes);
    const masAntigua = recientes[0] ?? ahora;
    return { permitido: false, reintentarEnSegundos: Math.max(1, Math.ceil((masAntigua + ventanaMs - ahora) / 1000)) };
  }
  recientes.push(ahora);
  solicitudes.set(ip, recientes);
  if (solicitudes.size > 10_000) {
    purgar(ahora, ventanaMs);
  }
  return { permitido: true };
}

function purgar(ahora: number, ventanaMs: number): void {
  for (const [ip, marcas] of solicitudes) {
    if (marcas.every((marca) => ahora - marca >= ventanaMs)) {
      solicitudes.delete(ip);
    }
  }
}

/** Solo para pruebas. */
export function reiniciarLimites(): void {
  solicitudes.clear();
}
