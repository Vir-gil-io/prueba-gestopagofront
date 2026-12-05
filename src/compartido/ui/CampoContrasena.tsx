'use client';

import { useState, type InputHTMLAttributes, type Ref } from 'react';
import { Campo } from './Campo';
import estilos from './CampoContrasena.module.css';
import { ListaRequisitos, type Requisito } from './ListaRequisitos';

export interface CampoContrasenaProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type'> {
  id: string;
  etiqueta: string;
  error?: string;
  /** Si se pasan, se muestran debajo y se actualizan mientras se escribe. */
  requisitos?: Requisito[];
  tituloRequisitos?: string;
  /** Nombre accesible del botón; cambia cuando hay dos campos en la misma pantalla. */
  textoMostrar?: string;
  ref?: Ref<HTMLInputElement>;
}

function IconoOjo({ tachado }: { tachado: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {tachado && <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

/**
 * Contraseña con botón para mostrarla y, opcionalmente, la lista de requisitos en vivo. No lleva texto de ayuda
 * entre la etiqueta y el control porque el botón se alinea con la primera línea.
 */
export function CampoContrasena({
  id,
  etiqueta,
  error,
  requisitos,
  tituloRequisitos = 'Tu contraseña necesita',
  textoMostrar = 'Mostrar contraseña',
  ref,
  ...resto
}: CampoContrasenaProps) {
  const [visible, setVisible] = useState(false);
  return (
    <div className={estilos.contenedor}>
      <div className={estilos.campo}>
        <Campo id={id} etiqueta={etiqueta} error={error}>
          <input {...resto} ref={ref} type={visible ? 'text' : 'password'} autoCapitalize="none" spellCheck={false} />
        </Campo>
        <button
          type="button"
          className={estilos.ver}
          aria-pressed={visible}
          aria-controls={id}
          onClick={() => setVisible((antes) => !antes)}
        >
          <IconoOjo tachado={visible} />
          <span aria-hidden="true">{visible ? 'Ocultar' : 'Mostrar'}</span>
          <span className="solo-lectores">{textoMostrar}</span>
        </button>
      </div>
      {requisitos && <ListaRequisitos titulo={tituloRequisitos} requisitos={requisitos} />}
    </div>
  );
}
