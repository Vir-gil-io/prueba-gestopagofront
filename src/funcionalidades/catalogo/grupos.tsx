import type { ReactNode } from 'react';
import type { Grupo } from '@/compartido/contrato/catalogo';

export interface DefinicionGrupo {
  grupo: Grupo;
  /** El mismo nombre que manda Spring en `grupoNombre`. */
  nombre: string;
  trazos: ReactNode;
}

/** Las seis categorías del catálogo, en el orden en que Spring las agrupa. Pictogramas de línea de 24 px. */
export const GRUPOS: readonly DefinicionGrupo[] = Object.freeze([
  {
    grupo: 'RECARGAS',
    nombre: 'Recargas',
    trazos: (
      <>
        <rect x="6.5" y="2.5" width="11" height="19" rx="2" />
        <path d="M10.5 18.5h3" />
        <path d="M12.8 6.5 10.2 11.5h3.6l-2.6 4" />
      </>
    ),
  },
  {
    grupo: 'SERVICIOS',
    nombre: 'Servicios',
    trazos: (
      <>
        <path d="M12 3a6 6 0 0 0-3.4 10.9c.6.5.9 1.2.9 2V17h5v-1.1c0-.8.3-1.5.9-2A6 6 0 0 0 12 3z" />
        <path d="M9.5 20h5" />
      </>
    ),
  },
  {
    grupo: 'TARJETAS',
    nombre: 'Tarjetas y entretenimiento',
    trazos: (
      <>
        <rect x="3" y="7.5" width="18" height="12.5" rx="2" />
        <path d="M9 7.5V20M3 12h18" />
        <path d="M9 7.5C7.8 5 5 4.6 5 6.2c0 1.2 2.2 1.5 4 1.3zm0 0c1.2-2.5 4-2.9 4-1.3 0 1.2-2.2 1.5-4 1.3z" />
      </>
    ),
  },
  {
    grupo: 'AUTOPISTAS',
    nombre: 'Autopistas y transporte',
    trazos: (
      <>
        <path d="M8 21 10.5 3M16 21 13.5 3" />
        <path d="M12 5.5v2M12 10.5v2.5M12 16.5v3" />
      </>
    ),
  },
  {
    grupo: 'GOBIERNO',
    nombre: 'Gobierno',
    trazos: (
      <>
        <path d="M3.5 9 12 4l8.5 5z" />
        <path d="M6.5 11.5v6M10.5 11.5v6M13.5 11.5v6M17.5 11.5v6" />
        <path d="M4.5 18h15M3 20.5h18" />
      </>
    ),
  },
  {
    grupo: 'FINANCIEROS',
    nombre: 'Financieros y seguros',
    trazos: (
      <>
        <path d="M12 3 5 6v5.5c0 4.4 3 8 7 9.5 4-1.5 7-5.1 7-9.5V6z" />
        <path d="M14 9.6c-.4-.7-1.1-1.1-2-1.1-1.1 0-2 .6-2 1.5s.9 1.3 2 1.5 2 .7 2 1.6-.9 1.5-2 1.5c-.9 0-1.7-.4-2-1.1M12 7.3v1.2M12 14.6v1.2" />
      </>
    ),
  },
]);

/** El pictograma toma el color del texto: así se invierte junto con el botón elegido. */
export function PictogramaGrupo({ trazos, className }: { trazos: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {trazos}
    </svg>
  );
}
