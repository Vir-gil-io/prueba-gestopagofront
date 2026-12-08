'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useId } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { CampoContrasena } from '@/compartido/ui/CampoContrasena';
import { requisitosContrasena } from '@/compartido/validacion/contrasena';
import { cambiarContrasena } from '../api/seguridad';
import { esquemaCambioContrasena, type ValoresCambioContrasena } from '../esquemas/seguridad';
import estilos from './Seguridad.module.css';

const EXITO = 'Cambiamos tu contraseña. Te enviamos un aviso a tu correo.';

/** Errores que ya se muestran en un campo (o que atiende el manejador global) y no llevan aviso aparte. */
function manejadoEnCampo(error: unknown): boolean {
  return (
    sesionTerminada(error) ||
    (error instanceof ErrorApi &&
      (error.tipo === 'CONTRASENA_ACTUAL_INCORRECTA' || error.errores.some((campo) => campo.campo === 'nueva')))
  );
}

/** Cambio de contraseña: la actual para confirmar, la nueva con sus requisitos en vivo y la confirmación. */
export function CambioContrasena() {
  const idTitulo = useId();
  const {
    register,
    handleSubmit,
    control,
    setError,
    reset,
    formState: { errors },
  } = useForm<ValoresCambioContrasena>({
    resolver: zodResolver(esquemaCambioContrasena),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { actual: '', nueva: '', confirmacion: '' },
  });
  const nueva = useWatch({ control, name: 'nueva' });
  const cambio = useMutation({
    mutationFn: cambiarContrasena,
    onSuccess: () => reset(),
    onError: (error) => {
      if (!(error instanceof ErrorApi)) {
        return;
      }
      if (error.tipo === 'CONTRASENA_ACTUAL_INCORRECTA') {
        setError('actual', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      const deNueva = error.errores.find((campo) => campo.campo === 'nueva');
      if (deNueva) {
        setError('nueva', { type: 'server', message: deNueva.mensaje }, { shouldFocus: true });
      }
    },
  });
  const avisoError = cambio.isError && !manejadoEnCampo(cambio.error);

  return (
    <section className={estilos.seccion} aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className={estilos.tituloSeccion}>
        Contraseña
      </h2>
      <p className={estilos.descripcion}>Para cambiarla te pedimos la actual: así confirmamos que eres tú.</p>
      <form
        className={estilos.formulario}
        noValidate
        onSubmit={handleSubmit(({ actual, nueva: contrasenaNueva }) => cambio.mutate({ actual, nueva: contrasenaNueva }))}
      >
        <CampoContrasena
          id="contrasena-actual"
          etiqueta="Contraseña actual"
          textoMostrar="Mostrar contraseña actual"
          autoComplete="current-password"
          error={errors.actual?.message}
          {...register('actual')}
        />
        <CampoContrasena
          id="contrasena-nueva"
          etiqueta="Contraseña nueva"
          textoMostrar="Mostrar contraseña nueva"
          autoComplete="new-password"
          error={errors.nueva?.message}
          requisitos={requisitosContrasena(nueva)}
          tituloRequisitos="Tu contraseña nueva necesita"
          {...register('nueva')}
        />
        <CampoContrasena
          id="contrasena-confirmacion"
          etiqueta="Confirma la contraseña nueva"
          textoMostrar="Mostrar confirmación"
          autoComplete="new-password"
          error={errors.confirmacion?.message}
          {...register('confirmacion')}
        />
        {cambio.isSuccess && (
          <Aviso tono="exito" enfocar>
            {EXITO}
          </Aviso>
        )}
        {avisoError && (
          <Aviso tono="error" enfocar>
            {cambio.error instanceof ErrorApi ? cambio.error.message : 'No pudimos cambiar tu contraseña. Inténtalo de nuevo.'}
          </Aviso>
        )}
        <div className={estilos.acciones}>
          <Boton type="submit" cargando={cambio.isPending}>
            Cambiar contraseña
          </Boton>
        </div>
      </form>
    </section>
  );
}
