'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { esAcceso, type RespuestaAcceso } from '@/compartido/contrato/autenticacion';
import type { Sesion } from '@/compartido/contrato/comun';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { mensajeDeMotivo } from '@/compartido/http/motivos';
import { Aviso, type AvisoProps } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { CampoContrasena } from '@/compartido/ui/CampoContrasena';
import { iniciarSesion, reemplazarSesion } from '../api/autenticacion';
import { destinoSeguro } from '../destino';
import { esquemaIngreso, type DatosIngreso } from '../esquemas/ingreso';
import { borrarVerificacion, guardarVerificacion } from '../estadoVerificacion';
import estilos from './Autenticacion.module.css';
import { DialogoSesionActiva } from './DialogoSesionActiva';

export interface FormularioIngresoProps {
  /** `?motivo=` con el que se llegó (sesión reemplazada, vencida, cierre...). */
  motivo: string | null;
  /** `?registro=ok`: la cuenta se acaba de crear. */
  registroListo: boolean;
  /** `?siguiente=`: a dónde quería ir antes de ingresar. Se valida al terminar la verificación. */
  siguiente: string | null;
}

const CAMPOS = ['correo', 'password'] as const;
const DESAFIO_TERMINADO = new Set(['DESAFIO_INVALIDO', 'DESAFIO_BLOQUEADO']);

function terminoElDesafio(error: Error | null): boolean {
  return error instanceof ErrorApi && DESAFIO_TERMINADO.has(error.tipo);
}

function tonoDelMotivo(motivo: string | null): AvisoProps['tono'] {
  if (motivo === 'CIERRE' || motivo === 'CONTRASENA_RESTABLECIDA') {
    return 'exito';
  }
  return motivo === 'USUARIO_INACTIVO' ? 'pendiente' : 'info';
}

export function FormularioIngreso({ motivo, registroListo, siguiente }: FormularioIngresoProps) {
  const router = useRouter();
  // Con el dispositivo recordado y otra sesión abierta, el reemplazo se confirma aquí mismo.
  const [sesionActiva, setSesionActiva] = useState<Sesion | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaIngreso),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: { correo: '', password: '' },
  });

  function entrar(acceso: RespuestaAcceso) {
    borrarVerificacion();
    router.replace(destinoSeguro(siguiente, acceso.rol));
  }

  const ingreso = useMutation({
    mutationFn: (datos: DatosIngreso) => iniciarSesion(datos),
    meta: { manejarSesion: false },
    onSuccess: (respuesta) => {
      if (esAcceso(respuesta)) {
        // Este navegador ya verificó hoy el segundo factor: no se pide otro código.
        entrar(respuesta);
        return;
      }
      guardarVerificacion({ ...respuesta, siguiente });
      router.push('/ingresar/verificacion');
    },
    onError: (error) => {
      if (!(error instanceof ErrorApi)) {
        return;
      }
      if (error.tipo === 'SESION_ACTIVA' && error.sesionActiva) {
        setSesionActiva(error.sesionActiva);
        return;
      }
      for (const { campo, mensaje } of error.errores) {
        const nombre = CAMPOS.find((candidato) => candidato === campo);
        if (nombre) {
          setError(nombre, { type: 'server', message: mensaje });
        }
      }
    },
  });

  const reemplazo = useMutation({
    mutationFn: reemplazarSesion,
    meta: { manejarSesion: false },
    onSuccess: entrar,
    onError: (error) => {
      // Si la confirmación venció, el diálogo se cierra y el aviso pide ingresar de nuevo.
      if (terminoElDesafio(error)) {
        setSesionActiva(null);
      }
    },
  });

  function enviar(datos: DatosIngreso) {
    reemplazo.reset();
    ingreso.mutate(datos);
  }

  const error = ingreso.error;
  const conErroresDeCampo =
    error instanceof ErrorApi && error.errores.some(({ campo }) => CAMPOS.some((nombre) => nombre === campo));
  const sesionYaAbierta = error instanceof ErrorApi && error.tipo === 'SESION_ACTIVA';
  const errorGeneral = terminoElDesafio(reemplazo.error)
    ? (reemplazo.error?.message ?? null)
    : error && !conErroresDeCampo && !sesionYaAbierta
      ? error.message
      : null;
  const mensajeMotivo = registroListo
    ? 'Tu cuenta quedó lista. Ingresa con tu correo y contraseña.'
    : mensajeDeMotivo(motivo);

  return (
    <>
      <header className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Ingresa a tu cuenta</h1>
        <p className={estilos.lead}>Usa el correo y la contraseña con los que te registraste.</p>
      </header>

      {(mensajeMotivo || errorGeneral) && (
        <div className={estilos.avisos}>
          {mensajeMotivo && <Aviso tono={registroListo ? 'exito' : tonoDelMotivo(motivo)}>{mensajeMotivo}</Aviso>}
          {errorGeneral && (
            <Aviso key={reemplazo.submittedAt || ingreso.submittedAt} tono="error" enfocar>
              {errorGeneral}
            </Aviso>
          )}
        </div>
      )}

      <form className={estilos.formulario} noValidate onSubmit={handleSubmit(enviar)}>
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

        <CampoContrasena
          id="password"
          etiqueta="Contraseña"
          error={errors.password?.message}
          autoComplete="current-password"
          {...register('password')}
        />
        <p className={estilos.olvido}>
          <Link href="/ingresar/recuperacion">¿Olvidaste tu contraseña?</Link>
        </p>

        <Boton type="submit" ancho cargando={ingreso.isPending}>
          Ingresar
        </Boton>
      </form>

      <p className={estilos.pie}>
        ¿Aún no tienes cuenta? <Link href="/registro">Crea tu cuenta</Link>
      </p>

      {sesionActiva && (
        <DialogoSesionActiva
          sesion={sesionActiva}
          confirmando={reemplazo.isPending}
          error={reemplazo.error && !terminoElDesafio(reemplazo.error) ? reemplazo.error.message : null}
          onConfirmar={() => reemplazo.mutate()}
          onCancelar={() => setSesionActiva(null)}
        />
      )}
    </>
  );
}
