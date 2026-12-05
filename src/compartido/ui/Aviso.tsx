'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import estilos from './Aviso.module.css';

export interface AvisoProps {
  tono: 'info' | 'exito' | 'error' | 'pendiente';
  titulo?: string;
  /** Lleva el foco al aviso al aparecer (errores de un formulario o de una operación). */
  enfocar?: boolean;
  children?: ReactNode;
}

/** Mensaje en línea. Los errores usan role="alert"; los demás, role="status". */
export function Aviso({ tono, titulo, enfocar = false, children }: AvisoProps) {
  const referencia = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (enfocar) {
      referencia.current?.focus();
    }
  }, [enfocar]);

  return (
    <div
      ref={referencia}
      role={tono === 'error' ? 'alert' : 'status'}
      tabIndex={enfocar ? -1 : undefined}
      className={`${estilos.aviso} ${estilos[tono]}`}
    >
      {titulo && <p className={estilos.titulo}>{titulo}</p>}
      {children && <div className={estilos.cuerpo}>{children}</div>}
    </div>
  );
}
