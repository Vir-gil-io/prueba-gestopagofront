/**
 * CSP con nonce por petición. `style-src-attr 'unsafe-inline'` porque next/image escribe atributos style;
 * las etiquetas <style> siguen exigiendo el nonce. Sin upgrade-insecure-requests para no romper
 * `next start` en http://localhost; en producción lo cubre HSTS.
 */
export function construirCsp(nonce: string, desarrollo: boolean): string {
  const scripts = [`'self'`, `'nonce-${nonce}'`, `'strict-dynamic'`];
  if (desarrollo) {
    // React usa eval en desarrollo para reconstruir pilas de llamadas; nunca en producción.
    scripts.push(`'unsafe-eval'`);
  }
  return [
    `default-src 'self'`,
    `script-src ${scripts.join(' ')}`,
    `style-src 'self' 'nonce-${nonce}'`,
    `style-src-attr 'unsafe-inline'`,
    `img-src 'self' data:`,
    `font-src 'self'`,
    `connect-src 'self'`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}

/** Encabezados de seguridad de cada respuesta. Nunca X-XSS-Protection: la protección es la CSP. */
export function encabezadosSeguridad(produccion: boolean): Record<string, string> {
  const encabezados: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  };
  if (produccion) {
    encabezados['Strict-Transport-Security'] = 'max-age=63072000; includeSubDomains';
  }
  return encabezados;
}
