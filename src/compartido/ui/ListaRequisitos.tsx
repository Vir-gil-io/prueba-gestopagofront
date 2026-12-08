import { useId } from 'react';
import estilos from './ListaRequisitos.module.css';

export interface Requisito {
  texto: string;
  cumplido: boolean;
}

/** Lista que se actualiza mientras se escribe; los lectores de pantalla oyen "cumplido" o "pendiente". */
export function ListaRequisitos({ titulo, requisitos }: { titulo: string; requisitos: Requisito[] }) {
  const idTitulo = useId();
  return (
    <div className={estilos.lista} aria-live="polite">
      <p id={idTitulo} className={estilos.titulo}>
        {titulo}
      </p>
      <ul aria-labelledby={idTitulo}>
        {requisitos.map((requisito) => (
          <li key={requisito.texto} className={requisito.cumplido ? estilos.cumplido : estilos.pendiente}>
            <svg className={estilos.marca} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              {requisito.cumplido ? (
                <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
              )}
            </svg>
            {requisito.texto}
            <span className="solo-lectores">: {requisito.cumplido ? 'cumplido' : 'pendiente'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
