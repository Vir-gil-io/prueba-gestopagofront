import { describe, expect, it } from 'vitest';
import { GET } from './route';

describe('GET /api/salud', () => {
  it('respondeOkSinCache', async () => {
    const respuesta = GET();

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ estado: 'ok' });
    expect(respuesta.headers.get('cache-control')).toBe('no-store');
  });
});
