'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { mensajeDeMotivo } from '@/compartido/http/motivos';
import { Aviso, type AvisoProps } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { iniciarSesion } from '../api/autenticacion';
import { esquemaIngreso, type DatosIngreso } from '../esquemas/ingreso';
import { guardarVerificacion } from '../estadoVerificacion';
import estilos from './Autenticacion.module.css';

export interface FormularioIngresoProps {
  /** `?motivo=` con el que se llegó (sesión reemplazada, vencida, cierre...). */
  motivo: string | null;
  /** `?registro=ok`: la cuenta se acaba de crear. */
  registroListo: boolean;
  /** `?siguiente=`: a dónde quería ir antes de ingresar. Se valida al terminar la verificación. */
  siguiente: string | null;
}

const CAMPOS = ['correo', 'password'] as const;

function tonoDelMotivo(motivo: string | null): AvisoProps['tono'] {
  if (motivo === 'CIERRE') {
    return 'exito';
  }
  return motivo === 'USUARIO_INACTIVO' ? 'pendiente' : 'info';
}

function IconoOjo({ tachado }: { tachado: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" strokeWidth="1.8" />
      {tachado && <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />}
    </svg>
  );
}

export function FormularioIngreso({ motivo, registroListo, siguiente }: FormularioIngresoProps) {
  const router = useRouter();
  const [verContrasena, setVerContrasena] = useState(false);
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

  const ingreso = useMutation({
    mutationFn: (datos: DatosIngreso) => iniciarSesion(datos),
    meta: { manejarSesion: false },
    onSuccess: (respuesta) => {
      guardarVerificacion({ ...respuesta, siguiente });
      router.push('/ingresar/verificacion');
    },
    onError: (error) => {
      if (!(error instanceof ErrorApi)) {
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

  const error = ingreso.error;
  const conErroresDeCampo =
    error instanceof ErrorApi && error.errores.some(({ campo }) => CAMPOS.some((nombre) => nombre === campo));
  const errorGeneral = error && !conErroresDeCampo ? error.message : null;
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
            <Aviso key={ingreso.submittedAt} tono="error" enfocar>
              {errorGeneral}
            </Aviso>
          )}
        </div>
      )}

      <form className={estilos.formulario} noValidate onSubmit={handleSubmit((datos) => ingreso.mutate(datos))}>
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

        <div className={estilos.contrasena}>
          <Campo id="password" etiqueta="Contraseña" error={errors.password?.message}>
            <input type={verContrasena ? 'text' : 'password'} autoComplete="current-password" {...register('password')} />
          </Campo>
          <button
            type="button"
            className={estilos.ver}
            aria-pressed={verContrasena}
            aria-controls="password"
            onClick={() => setVerContrasena((visible) => !visible)}
          >
            <IconoOjo tachado={verContrasena} />
            <span aria-hidden="true">{verContrasena ? 'Ocultar' : 'Mostrar'}</span>
            <span className="solo-lectores">Mostrar contraseña</span>
          </button>
        </div>

        <Boton type="submit" ancho cargando={ingreso.isPending}>
          Ingresar
        </Boton>
      </form>

      <p className={estilos.pie}>
        ¿Aún no tienes cuenta? <Link href="/registro">Crea tu cuenta</Link>
      </p>
    </>
  );
}
