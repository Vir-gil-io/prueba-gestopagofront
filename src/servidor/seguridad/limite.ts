import 'server-only';
import type { NextRequest } from 'next/server';

export const LIMITE_POR_MINUTO = 20;
export const VENTANA_MS = 60_000;

/** Marcas de tiempo por IP. En memoria: basta para una sola instancia (Railway); se documenta el límite. */
const solicitudes = new Map<string, number[]>();

/**
 * IP del cliente. En Railway manda X-Real-IP, que pone su proxy de entrada; el primer valor de X-Forwarded-For
 * lo escribe quien llama y solo se usa fuera de Railway (local y pruebas funcionales).
 */
function ipDe(req: NextRequest): string {
  const real = req.headers.get('x-real-ip')?.trim();
  const primera = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return real || primera || 'desconocida';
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
