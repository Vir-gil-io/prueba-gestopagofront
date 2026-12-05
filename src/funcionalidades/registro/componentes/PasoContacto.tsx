'use client';

import { Controller, useFormContext } from 'react-hook-form';
import { agruparTelefono } from '@/compartido/formato/telefono';
import { Campo } from '@/compartido/ui/Campo';
import type { ValoresRegistro } from '../esquemas/registro';
import estilos from './Registro.module.css';

/** Solo los dígitos, sin lada internacional si se pegó con ella (+52 o +52 1). */
export function digitosTelefono(texto: string): string {
  const digitos = texto.replace(/\D/g, '');
  if (digitos.length === 12 && digitos.startsWith('52')) {
    return digitos.slice(2);
  }
  if (digitos.length === 13 && digitos.startsWith('521')) {
    return digitos.slice(3);
  }
  return digitos.slice(0, 10);
}

function CampoTelefono({
  nombre,
  id,
  etiqueta,
  autoComplete,
}: {
  nombre: 'contacto.telefonoMovil' | 'contacto.telefonoAlternativo';
  id: string;
  etiqueta: string;
  autoComplete: string;
}) {
  const { control } = useFormContext<ValoresRegistro>();
  return (
    <Controller
      control={control}
      name={nombre}
      render={({ field, fieldState }) => (
        <Campo id={id} etiqueta={etiqueta} ayuda="10 dígitos" error={fieldState.error?.message}>
          <input
            ref={field.ref}
            name={field.name}
            type="tel"
            inputMode="numeric"
            autoComplete={autoComplete}
            value={agruparTelefono(field.value)}
            onChange={(evento) => field.onChange(digitosTelefono(evento.target.value))}
            onBlur={field.onBlur}
          />
        </Campo>
      )}
    />
  );
}

/** Paso 2: el correo es el usuario y el destino de los códigos; los teléfonos se ven agrupados. */
export function PasoContacto() {
  const { register, formState } = useFormContext<ValoresRegistro>();
  const errores = formState.errors.contacto;
  return (
    <>
      <Campo
        id="correo"
        etiqueta="Correo"
        ayuda="Será tu usuario para ingresar; ahí te enviaremos los códigos de verificación."
        error={errores?.correo?.message}
      >
        <input
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          {...register('contacto.correo')}
        />
      </Campo>
      <div className={estilos.par}>
        <CampoTelefono nombre="contacto.telefonoMovil" id="telefonoMovil" etiqueta="Teléfono celular" autoComplete="tel-national" />
        <CampoTelefono
          nombre="contacto.telefonoAlternativo"
          id="telefonoAlternativo"
          etiqueta="Teléfono alternativo (opcional)"
          autoComplete="off"
        />
      </div>
    </>
  );
}
