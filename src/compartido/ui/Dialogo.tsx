'use client';

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type SyntheticEvent } from 'react';
import estilos from './Dialogo.module.css';

const ENFOCABLES = '[autofocus], button:not([disabled]), [href], input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export interface DialogoProps {
  abierto: boolean;
  titulo: string;
  descripcion?: ReactNode;
  onCerrar: () => void;
  acciones: ReactNode;
  children?: ReactNode;
}

/** <dialog> nativo: atrapa el foco, Escape lo cierra y al cerrar el foco vuelve a quien lo abrió. */
export function Dialogo({ abierto, titulo, descripcion, onCerrar, acciones, children }: DialogoProps) {
  const referencia = useRef<HTMLDialogElement>(null);
  const anterior = useRef<HTMLElement | null>(null);
  const idTitulo = useId();
  const idDescripcion = useId();

  useEffect(() => {
    const dialogo = referencia.current;
    if (!dialogo || !abierto) {
      return;
    }
    anterior.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialogo.open) {
      dialogo.showModal();
    }
    // showModal enfoca el primer control en los navegadores; se asegura igual en todos.
    if (!dialogo.contains(document.activeElement)) {
      (dialogo.querySelector<HTMLElement>(ENFOCABLES) ?? dialogo).focus();
    }
    return () => {
      if (dialogo.open) {
        dialogo.close();
      }
      anterior.current?.focus();
    };
  }, [abierto]);

  if (!abierto) {
    return null;
  }

  function cancelar(evento: SyntheticEvent) {
    evento.preventDefault();
    onCerrar();
  }

  function alTeclear(evento: KeyboardEvent<HTMLDialogElement>) {
    if (evento.key === 'Escape') {
      cancelar(evento);
    }
  }

  return (
    <dialog
      ref={referencia}
      className={estilos.dialogo}
      tabIndex={-1}
      aria-labelledby={idTitulo}
      aria-describedby={descripcion ? idDescripcion : undefined}
      onCancel={cancelar}
      onKeyDown={alTeclear}
    >
      <h2 id={idTitulo} className={estilos.titulo}>
        {titulo}
      </h2>
      {descripcion && (
        <div id={idDescripcion} className={estilos.descripcion}>
          {descripcion}
        </div>
      )}
      {children}
      <div className={estilos.acciones}>{acciones}</div>
    </dialog>
  );
}
