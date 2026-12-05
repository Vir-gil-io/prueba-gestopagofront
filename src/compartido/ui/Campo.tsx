import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import estilos from './Campo.module.css';

export interface CampoProps {
  id: string;
  etiqueta: ReactNode;
  ayuda?: ReactNode;
  error?: string;
  /** Un solo control (input, select o textarea). */
  children: ReactElement<Record<string, unknown>>;
}

/** Etiqueta, ayuda y error de un control. Inyecta id, aria-describedby y aria-invalid. */
export function Campo({ id, etiqueta, ayuda, error, children }: CampoProps) {
  const idAyuda = ayuda ? `${id}-ayuda` : undefined;
  const idError = error ? `${id}-error` : undefined;
  const describe = [idAyuda, idError].filter(Boolean).join(' ') || undefined;
  const control = isValidElement(children)
    ? cloneElement(children, { id, 'aria-describedby': describe, 'aria-invalid': error ? true : undefined })
    : children;
  return (
    <div className={`${estilos.campo} ${error ? estilos.conError : ''}`}>
      <label className={estilos.etiqueta} htmlFor={id}>
        {etiqueta}
      </label>
      {ayuda && (
        <p id={idAyuda} className={estilos.ayuda}>
          {ayuda}
        </p>
      )}
      {control}
      {error && <MensajeError id={idError}>{error}</MensajeError>}
    </div>
  );
}

/** El error de un campo, con su ícono. También lo usan los grupos de opciones (fieldset) que no pasan por Campo. */
export function MensajeError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className={estilos.error}>
      <svg className={estilos.icono} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M8 4.2v4.6M8 10.8v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {children}
    </p>
  );
}
