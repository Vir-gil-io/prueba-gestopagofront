import type { ButtonHTMLAttributes } from 'react';
import estilos from './Boton.module.css';

export interface BotonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: 'principal' | 'secundario' | 'peligro' | 'enlace';
  cargando?: boolean;
  /** Ocupa todo el ancho disponible. */
  ancho?: boolean;
}

/** Botón con objetivo táctil de 44 px. Mientras carga conserva su texto, se deshabilita y anuncia aria-busy. */
export function Boton({
  variante = 'principal',
  cargando = false,
  ancho = false,
  disabled,
  type = 'button',
  className,
  children,
  ...resto
}: BotonProps) {
  const clases = [estilos.boton, estilos[variante], ancho ? estilos.ancho : '', className ?? ''].filter(Boolean).join(' ');
  return (
    <button
      {...resto}
      type={type}
      className={clases}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
    >
      {cargando && <span className={estilos.giro} aria-hidden="true" />}
      {children}
    </button>
  );
}
