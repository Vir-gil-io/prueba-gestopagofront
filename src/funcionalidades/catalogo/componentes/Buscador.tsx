'use client';

import { useCriterioCatalogo } from '../criterio';
import estilos from './Catalogo.module.css';

/** Busca mientras se escribe (300 ms después de la última tecla), sin botón. */
export function Buscador() {
  const { textoEscrito, escribir } = useCriterioCatalogo();
  return (
    <div role="search" className={estilos.buscador}>
      <label htmlFor="buscar-servicio" className={estilos.etiquetaBuscador}>
        Buscar servicio
      </label>
      <div className={estilos.campoBuscar}>
        <svg className={estilos.lupa} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="m15.5 15.5 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id="buscar-servicio"
          type="search"
          value={textoEscrito}
          onChange={(evento) => escribir(evento.target.value)}
          placeholder="Telcel, CFE, Netflix…"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={60}
        />
      </div>
    </div>
  );
}
