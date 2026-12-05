'use client';

import { useFormContext, useWatch } from 'react-hook-form';
import { CampoContrasena } from '@/compartido/ui/CampoContrasena';
import { requisitosContrasena } from '@/compartido/validacion/contrasena';
import type { ValoresRegistro } from '../esquemas/registro';
import estilos from './Registro.module.css';

/** Paso 5: la contraseña con sus requisitos en vivo y la confirmación. */
export function PasoContrasena() {
  const { register, control, formState } = useFormContext<ValoresRegistro>();
  const password = useWatch({ control, name: 'password' });
  return (
    <>
      <CampoContrasena
        id="password"
        etiqueta="Contraseña"
        autoComplete="new-password"
        error={formState.errors.password?.message}
        requisitos={requisitosContrasena(password)}
        {...register('password')}
      />
      <CampoContrasena
        id="confirmacion"
        etiqueta="Confirma tu contraseña"
        textoMostrar="Mostrar confirmación"
        autoComplete="new-password"
        error={formState.errors.confirmacion?.message}
        {...register('confirmacion')}
      />
      <p className={estilos.nota}>
        Al crear tu cuenta abrimos también tu cuenta de depósito, con la que pagarás tus servicios.
      </p>
    </>
  );
}
