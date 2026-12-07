import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { limitarPorIp, reiniciarLimites } from './limite';

function desde(ip?: string): NextRequest {
  const encabezados: Record<string, string> = ip ? { 'x-forwarded-for': ip } : {};
  return new NextRequest('http://localhost:3000/api/auth/login', { method: 'POST', headers: encabezados });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));
  reiniciarLimites();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('limitarPorIp', () => {
  it('laSolicitud21EnUnMinutoSeRechazaConRetryAfter', () => {
    for (let i = 0; i < 20; i++) {
      expect(limitarPorIp(desde('203.0.113.7, 10.0.0.1'))).toEqual({ permitido: true });
      vi.advanceTimersByTime(1_000);
    }

    expect(limitarPorIp(desde('203.0.113.7'))).toEqual({ permitido: false, reintentarEnSegundos: 40 });
  });

  it('ipsDistintasNoSeAfectan', () => {
    for (let i = 0; i < 20; i++) {
      limitarPorIp(desde('203.0.113.7'));
    }

    expect(limitarPorIp(desde('203.0.113.7')).permitido).toBe(false);
    expect(limitarPorIp(desde('198.51.100.2')).permitido).toBe(true);
    expect(limitarPorIp(desde()).permitido).toBe(true);
  });

  it('laVentanaSeLiberaAlPasarUnMinuto', () => {
    for (let i = 0; i < 20; i++) {
      limitarPorIp(desde('203.0.113.7'));
    }
    expect(limitarPorIp(desde('203.0.113.7')).permitido).toBe(false);

    vi.advanceTimersByTime(60_001);

    expect(limitarPorIp(desde('203.0.113.7')).permitido).toBe(true);
  });

  it('detrasDeRailwayCuentaPorXRealIpAunqueCambieXForwardedFor', () => {
    // Railway pone X-Real-IP con la IP del cliente; X-Forwarded-For lo puede inventar quien llama.
    const conIpReal = (inventada: string) =>
      new NextRequest('http://localhost:3000/api/auth/login', {
        method: 'POST',
        headers: { 'x-real-ip': '198.51.100.9', 'x-forwarded-for': inventada },
      });
    for (let i = 0; i < 20; i++) {
      expect(limitarPorIp(conIpReal(`10.0.0.${i}`)).permitido).toBe(true);
    }

    expect(limitarPorIp(conIpReal('10.0.0.250')).permitido).toBe(false);
  });

  it('aceptaLimiteYVentanaPropios', () => {
    expect(limitarPorIp(desde('192.0.2.1'), 1, 10_000).permitido).toBe(true);
    expect(limitarPorIp(desde('192.0.2.1'), 1, 10_000)).toEqual({ permitido: false, reintentarEnSegundos: 10 });
  });
});
