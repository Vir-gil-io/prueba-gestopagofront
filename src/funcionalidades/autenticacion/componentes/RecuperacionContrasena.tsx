'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { RecuperacionSolicitada } from '@/compartido/contrato/autenticacion';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { CampoContrasena } from '@/compartido/ui/CampoContrasena';
import { requisitosContrasena } from '@/compartido/validacion/contrasena';
import { restablecerContrasena, solicitarRestablecimiento } from '../api/autenticacion';
import {
  esquemaRestablecimiento,
  esquemaSolicitudRestablecimiento,
  type DatosRestablecimiento,
  type DatosSolicitudRestablecimiento,
} from '../esquemas/recuperacion';
import { minutosYSegundos, useCuentaRegresiva } from '../hooks/useCuentaRegresiva';
import estilos from './Autenticacion.module.css';

/** Respuestas de Spring que se explican en el campo del código. */
const CODIGO_RECHAZADO = new Set(['CODIGO_INCORRECTO', 'CODIGO_NO_VIGENTE']);
const CAMPOS_PASO_DOS = ['codigo', 'nueva'] as const;

interface Solicitud {
  correo: string;
  envio: RecuperacionSolicitada;
}

/**
 * "Olvidé mi contraseña" en dos pasos: el correo y, con el código que llega, la contraseña nueva. La respuesta del
 * primer paso es la misma aunque el correo no esté registrado, así que el texto dice "si está registrado".
 */
export function RecuperacionContrasena() {
  const [solicitud, setSolicitud] = useState<Solicitud | null>(null);
  const [correoAnterior, setCorreoAnterior] = useState('');

  if (!solicitud) {
    return <PasoCorreo correoInicial={correoAnterior} onEnviado={setSolicitud} />;
  }
  return (
    <PasoCodigo
      {...solicitud}
      onOtroCorreo={() => {
        setCorreoAnterior(solicitud.correo);
        setSolicitud(null);
      }}
    />
  );
}

function PasoCorreo({ correoInicial, onEnviado }: { correoInicial: string; onEnviado: (solicitud: Solicitud) => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaSolicitudRestablecimiento),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { correo: correoInicial },
  });
  const solicitud = useMutation({
    mutationFn: (datos: DatosSolicitudRestablecimiento) => solicitarRestablecimiento(datos),
    meta: { manejarSesion: false },
    onSuccess: (envio, { correo }) => onEnviado({ correo, envio }),
    onError: (error) => {
      const deCorreo = error instanceof ErrorApi ? error.errores.find(({ campo }) => campo === 'correo') : undefined;
      if (deCorreo) {
        setError('correo', { type: 'server', message: deCorreo.mensaje }, { shouldFocus: true });
      }
    },
  });
  const error = solicitud.error;
  const enCampo = error instanceof ErrorApi && error.errores.some(({ campo }) => campo === 'correo');

  return (
    <>
      <header className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Restablece tu contraseña</h1>
        <p className={estilos.lead}>
          Escribe el correo con el que te registraste y te enviaremos un código para crear una contraseña nueva.
        </p>
      </header>

      {error && !enCampo && (
        <div className={estilos.avisos}>
          <Aviso key={solicitud.submittedAt} tono="error" enfocar>
            {error.message}
          </Aviso>
        </div>
      )}

      <form className={estilos.formulario} noValidate onSubmit={handleSubmit((datos) => solicitud.mutate(datos))}>
        <Campo id="correo" etiqueta="Correo" error={errors.correo?.message}>
          <input
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            {...register('correo')}
          />
        </Campo>
        <Boton type="submit" ancho cargando={solicitud.isPending}>
          Enviar código
        </Boton>
      </form>

      <p className={estilos.pie}>
        ¿La recordaste? <Link href="/ingresar">Vuelve a ingresar</Link>
      </p>
    </>
  );
}

function PasoCodigo({ correo, envio, onOtroCorreo }: Solicitud & { onOtroCorreo: () => void }) {
  const router = useRouter();
  const cuenta = useCuentaRegresiva(envio.reenviarEnSegundos);
  const minutos = Math.max(1, Math.round(envio.expiraEn / 60));
  const {
    register,
    handleSubmit,
    control,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaRestablecimiento),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { codigo: '', nueva: '', confirmacion: '' },
  });
  const nueva = useWatch({ control, name: 'nueva' });

  const restablecimiento = useMutation({
    mutationFn: ({ codigo, nueva: contrasena }: DatosRestablecimiento) =>
      restablecerContrasena({ correo, codigo, nueva: contrasena }),
    meta: { manejarSesion: false },
    onSuccess: () => router.push('/ingresar?motivo=CONTRASENA_RESTABLECIDA'),
    onError: (error) => {
      if (!(error instanceof ErrorApi)) {
        return;
      }
      if (CODIGO_RECHAZADO.has(error.tipo)) {
        setError('codigo', { type: 'server', message: error.message }, { shouldFocus: true });
        return;
      }
      for (const nombre of CAMPOS_PASO_DOS) {
        const deCampo = error.errores.find(({ campo }) => campo === nombre);
        if (deCampo) {
          setError(nombre, { type: 'server', message: deCampo.mensaje }, { shouldFocus: true });
        }
      }
    },
  });
  const reenvio = useMutation({
    mutationFn: () => solicitarRestablecimiento({ correo }),
    meta: { manejarSesion: false },
    onSuccess: (respuesta) => cuenta.reiniciar(respuesta.reenviarEnSegundos),
  });

  const error = restablecimiento.error;
  const enCampo =
    error instanceof ErrorApi &&
    (CODIGO_RECHAZADO.has(error.tipo) || error.errores.some(({ campo }) => CAMPOS_PASO_DOS.some((nombre) => nombre === campo)));
  const errorGeneral = (error && !enCampo ? error : null) ?? reenvio.error;

  return (
    <>
      <header className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Crea tu contraseña nueva</h1>
      </header>

      <div className={estilos.avisos}>
        <Aviso tono="info" enfocar>
          Si <span className={estilos.correo}>{correo}</span> está registrado, te enviamos un código de 6 dígitos. Vence
          en {minutos} {minutos === 1 ? 'minuto' : 'minutos'}.
        </Aviso>
        {reenvio.isSuccess && <Aviso tono="exito">Te enviamos un código nuevo. El anterior ya no sirve.</Aviso>}
        {errorGeneral && (
          <Aviso key={`${restablecimiento.submittedAt}-${reenvio.submittedAt}`} tono="error" enfocar>
            {errorGeneral.message}
          </Aviso>
        )}
      </div>

      <form className={estilos.formulario} noValidate onSubmit={handleSubmit((datos) => restablecimiento.mutate(datos))}>
        {/* Para que el gestor de contraseñas guarde la nueva con la cuenta correcta. */}
        <input type="email" autoComplete="username" value={correo} readOnly hidden />
        <Campo id="codigo" etiqueta="Código del correo" error={errors.codigo?.message}>
          <input type="text" inputMode="numeric" autoComplete="one-time-code" spellCheck={false} {...register('codigo')} />
        </Campo>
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
        <Boton type="submit" ancho cargando={restablecimiento.isPending}>
          Cambiar contraseña
        </Boton>
      </form>

      <div className={estilos.enlaces}>
        <Boton variante="enlace" disabled={cuenta.restante > 0} cargando={reenvio.isPending} onClick={() => reenvio.mutate()}>
          {cuenta.restante > 0 ? `Reenviar código en ${minutosYSegundos(cuenta.restante)}` : 'Reenviar código'}
        </Boton>
        <Boton variante="enlace" onClick={onOtroCorreo}>
          Usar otro correo
        </Boton>
      </div>
    </>
  );
}
