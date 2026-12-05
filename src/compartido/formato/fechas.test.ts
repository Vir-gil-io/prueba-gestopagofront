import { describe, expect, it } from 'vitest';
import { formatearDiaMes, mismoDia } from './fechas';

describe('formatearDiaMes y mismoDia', () => {
  it('nombraElDiaYElMesEnHoraDelCentro', () => {
    expect(formatearDiaMes('2026-12-03T16:42:00Z')).toBe('3 de diciembre');
    // 01:30 UTC del 4 es todavía el 3 en la Ciudad de México.
    expect(formatearDiaMes('2026-12-04T01:30:00Z')).toBe('3 de diciembre');
  });

  it('comparaElDiaEnHoraDelCentro', () => {
    const mediodia = new Date('2026-12-05T18:00:00Z');
    expect(mismoDia('2026-12-05T16:42:00Z', mediodia)).toBe(true);
    expect(mismoDia('2026-12-05T03:00:00Z', mediodia)).toBe(false);
  });
});
