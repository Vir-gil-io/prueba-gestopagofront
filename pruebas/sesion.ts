import type { SesionConTotp } from '@/compartido/contrato/autenticacion';

/** Sesión web vigente (último uso: ahora), sin app autenticadora. */
export function sesion(cambios: Partial<SesionConTotp> = {}): SesionConTotp {
  return {
    plataforma: 'WEB',
    dispositivo: 'Chrome en Windows',
    inicio: '2026-12-05T14:05:00Z',
    ultimoUso: new Date().toISOString(),
    expiraMaximo: '2026-12-05T22:05:00Z',
    totpActivo: false,
    ...cambios,
  };
}

/** Diez códigos de recuperación con la forma XXXXX-XXXXX. */
export const CODIGOS = Array.from({ length: 10 }, (_, i) => `K7Q2${i}-9XWP${i}`);
