'use client';

import { Controller, useFormContext } from 'react-hook-form';
import type { DatoPago } from '@/compartido/contrato/catalogo';
import { agruparTelefono, digitosTelefono } from '@/compartido/formato/telefono';
import { Campo } from '@/compartido/ui/Campo';
import type { ValoresCompra } from '../esquemas/compra';
import estilos from './Catalogo.module.css';

/** El dato que pide el servicio para pagar: el celular a recargar, la referencia del recibo o nada. */
export function CampoDatoPago({ datoPago }: { datoPago: DatoPago }) {
  const { control, register, formState } = useFormContext<ValoresCompra>();

  if (datoPago === 'TELEFONO') {
    return (
      <Controller
        control={control}
        name="telefono"
        render={({ field, fieldState }) => (
          <Campo id="telefono" etiqueta="Número a recargar" ayuda="10 dígitos" error={fieldState.error?.message}>
            <input
              ref={field.ref}
              name={field.name}
              value={agruparTelefono(field.value)}
              onChange={(evento) => field.onChange(digitosTelefono(evento.target.value))}
              onBlur={field.onBlur}
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              className={estilos.dato}
            />
          </Campo>
        )}
      />
    );
  }

  if (datoPago === 'REFERENCIA') {
    return (
      <Campo
        id="referencia"
        etiqueta="Referencia"
        ayuda="Como aparece en tu recibo. Los espacios y guiones se quitan solos."
        error={formState.errors.referencia?.message}
      >
        <input
          {...register('referencia')}
          maxLength={120}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className={estilos.dato}
        />
      </Campo>
    );
  }

  return <p className={estilos.nota}>Recibirás tu código en el comprobante.</p>;
}
