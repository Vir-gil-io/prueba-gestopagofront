'use client';

import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { MetodoSegundoFactor } from '@/compartido/contrato/autenticacion';
import estilos from './Autenticacion.module.css';

export const ETIQUETAS_METODO: Readonly<Record<MetodoSegundoFactor, string>> = Object.freeze({
  TOTP: 'App autenticadora',
  CORREO: 'Código por correo',
  RECUPERACION: 'Código de recuperación',
});

const ORDEN: readonly MetodoSegundoFactor[] = ['TOTP', 'CORREO', 'RECUPERACION'];

export function ordenarMetodos(metodos: readonly MetodoSegundoFactor[]): MetodoSegundoFactor[] {
  return ORDEN.filter((metodo) => metodos.includes(metodo));
}

/** La app autenticadora si está activa; si no, el correo. */
export function metodoInicial(metodos: readonly MetodoSegundoFactor[]): MetodoSegundoFactor {
  if (metodos.includes('TOTP')) {
    return 'TOTP';
  }
  return metodos.includes('CORREO') ? 'CORREO' : (ordenarMetodos(metodos)[0] ?? 'CORREO');
}

export interface SelectorMetodoProps {
  metodos: readonly MetodoSegundoFactor[];
  elegido: MetodoSegundoFactor;
  onElegir: (metodo: MetodoSegundoFactor) => void;
  children: ReactNode;
}

/**
 * Pestañas con los métodos disponibles. La activación es manual (Enter o Espacio): elegir el correo envía un
 * código, así que recorrer las pestañas con las flechas no debe enviarlo.
 */
export function SelectorMetodo({ metodos, elegido, onElegir, children }: SelectorMetodoProps) {
  const base = useId();
  const pestanas = useRef(new Map<MetodoSegundoFactor, HTMLButtonElement>());
  const visibles = ordenarMetodos(metodos);

  if (visibles.length <= 1) {
    return <div className={estilos.panel}>{children}</div>;
  }

  const idPestana = (metodo: MetodoSegundoFactor) => `${base}-${metodo}`;

  // Cada pestaña atiende sus flechas: el foco vive en ellas (tabindex itinerante), no en la lista.
  function moverFoco(evento: KeyboardEvent<HTMLButtonElement>, desde: MetodoSegundoFactor) {
    const actual = visibles.indexOf(desde);
    const destinos: Record<string, number> = {
      ArrowRight: (actual + 1) % visibles.length,
      ArrowLeft: (actual - 1 + visibles.length) % visibles.length,
      Home: 0,
      End: visibles.length - 1,
    };
    const indice = destinos[evento.key];
    if (indice === undefined) {
      return;
    }
    evento.preventDefault();
    const destino = visibles[indice];
    if (destino) {
      pestanas.current.get(destino)?.focus();
    }
  }

  return (
    <>
      <div role="tablist" aria-label="Cómo quieres verificar" className={estilos.metodos}>
        {visibles.map((metodo) => (
          <button
            key={metodo}
            ref={(nodo) => {
              if (nodo) {
                pestanas.current.set(metodo, nodo);
              } else {
                pestanas.current.delete(metodo);
              }
            }}
            id={idPestana(metodo)}
            type="button"
            role="tab"
            aria-selected={metodo === elegido}
            aria-controls={`${base}-panel`}
            tabIndex={metodo === elegido ? 0 : -1}
            className={estilos.metodo}
            onClick={() => onElegir(metodo)}
            onKeyDown={(evento) => moverFoco(evento, metodo)}
          >
            {ETIQUETAS_METODO[metodo]}
          </button>
        ))}
      </div>
      <div id={`${base}-panel`} role="tabpanel" aria-labelledby={idPestana(elegido)} className={estilos.panel}>
        {children}
      </div>
    </>
  );
}
