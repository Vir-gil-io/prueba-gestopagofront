import { describe, expect, it } from 'vitest';
import { construirCsp, encabezadosSeguridad } from './csp';

function directiva(csp: string, nombre: string): string {
  return csp.split(';').map((parte) => parte.trim()).find((parte) => parte.startsWith(`${nombre} `)) ?? '';
}

describe('construirCsp', () => {
  it('incluyeElNonceYNoPermiteScriptsEnLinea', () => {
    const csp = construirCsp('abc', false);
    const scripts = directiva(csp, 'script-src');

    expect(scripts).toContain(`'nonce-abc'`);
    expect(scripts).toContain(`'strict-dynamic'`);
    expect(scripts).not.toContain(`'unsafe-inline'`);
    expect(directiva(csp, 'style-src')).toBe(`style-src 'self' 'nonce-abc'`);
    expect(csp).toBe(
      `default-src 'self'; script-src 'self' 'nonce-abc' 'strict-dynamic'; style-src 'self' 'nonce-abc'; ` +
        `style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; ` +
        `object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`,
    );
  });

  it('prohibeSerIncrustada', () => {
    expect(construirCsp('abc', false)).toContain(`frame-ancestors 'none'`);
  });

  it('soloEnDesarrolloPermiteEval', () => {
    expect(directiva(construirCsp('abc', true), 'script-src')).toContain(`'unsafe-eval'`);
    expect(construirCsp('abc', false)).not.toContain('unsafe-eval');
  });
});

describe('encabezadosSeguridad', () => {
  it('noIncluyeXXssProtection', () => {
    const encabezados = encabezadosSeguridad(true);
    const nombres = Object.keys(encabezados).map((nombre) => nombre.toLowerCase());

    expect(nombres).not.toContain('x-xss-protection');
    expect(encabezados).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
    });
  });

  it('hstsSoloEnProduccion', () => {
    expect(encabezadosSeguridad(true)['Strict-Transport-Security']).toBe('max-age=63072000; includeSubDomains');
    expect(encabezadosSeguridad(false)).not.toHaveProperty('Strict-Transport-Security');
  });
});
