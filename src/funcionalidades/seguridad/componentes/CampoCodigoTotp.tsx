'use client';

import type { UseFormRegisterReturn } from 'react-hook-form';
import { Campo } from '@/compartido/ui/Campo';
import { limpiarCodigo } from '../../autenticacion/esquemas/ingreso';

/** El código de 6 dígitos de la app: teclado numérico, autocompletado de códigos y solo dígitos al pegar. */
export function CampoCodigoTotp({
  id,
  error,
  registro,
}: {
  id: string;
  error: string | undefined;
  registro: UseFormRegisterReturn<'codigo'>;
}) {
  return (
    <Campo id={id} etiqueta="Código de 6 dígitos" ayuda="El que muestra tu app en este momento." error={error}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        spellCheck={false}
        maxLength={6}
        {...registro}
        onChange={(evento) => {
          evento.target.value = limpiarCodigo('TOTP', evento.target.value);
          return registro.onChange(evento);
        }}
      />
    </Campo>
  );
}
