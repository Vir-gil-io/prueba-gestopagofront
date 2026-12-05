'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useEffect, useId, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { CLAVE_SESION } from '@/compartido/http/clienteConsultas';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { activarTotp, iniciarEnrolamiento, type EnrolamientoWeb } from '../api/seguridad';
import { esquemaCodigoTotp, type ValoresCodigoTotp } from '../esquemas/seguridad';
import { useCopiar } from '../hooks/useCopiar';
import { CampoCodigoTotp } from './CampoCodigoTotp';
import { avisoDeErrorDeCodigo } from './errores';
import estilos from './Seguridad.module.css';

/** Los tres pasos: escanear el QR (o escribir la clave) y confirmar con el primer código de la app. */
function PasosActivacion({
  enrolamiento,
  onActivada,
  onCancelar,
}: {
  enrolamiento: EnrolamientoWeb;
  onActivada: (codigos: string[]) => void;
  onCancelar: () => void;
}) {
  const idCodigo = useId();
  const pasos = useRef<HTMLOListElement>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const { copiar, copiado, fallo } = useCopiar();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ValoresCodigoTotp>({ resolver: zodResolver(esquemaCodigoTotp), defaultValues: { codigo: '' } });
  const activacion = useMutation({
    mutationFn: activarTotp,
    onSuccess: (datos) => onActivada(datos.codigos),
    onError: (error) => setAviso(avisoDeErrorDeCodigo(error, setError, 'codigo')),
  });

  // El botón que abrió los pasos desaparece: el foco pasa a los pasos para no perderse.
  useEffect(() => {
    pasos.current?.focus();
  }, []);

  return (
    <ol ref={pasos} tabIndex={-1} className={estilos.pasos} aria-label="Pasos para activar la app autenticadora">
      <li className={estilos.paso}>
        <p className={estilos.tituloPaso}>Escanea este código con tu app autenticadora</p>
        <p className={estilos.descripcion}>Por ejemplo, Google Authenticator o Microsoft Authenticator.</p>
        <Image
          className={estilos.qr}
          src={enrolamiento.qr}
          alt="Código QR para tu app autenticadora"
          width={200}
          height={200}
          unoptimized
        />
      </li>
      <li className={estilos.paso}>
        <p className={estilos.tituloPaso}>¿No puedes escanearlo? Escribe esta clave en la app</p>
        <p className={estilos.secreto}>{enrolamiento.secreto}</p>
        <div className={estilos.acciones}>
          <Boton variante="secundario" onClick={() => void copiar(enrolamiento.secreto.replace(/\s/g, ''))}>
            Copiar clave
          </Boton>
          <span className={estilos.confirmacionCopia} role="status">
            {copiado ? 'Copiamos la clave.' : ''}
          </span>
        </div>
        {fallo && <Aviso tono="error">No pudimos copiar. Selecciona la clave y cópiala a mano.</Aviso>}
      </li>
      <li className={estilos.paso}>
        <p className={estilos.tituloPaso}>Escribe el código que muestra la app</p>
        <form
          className={estilos.formularioCodigo}
          noValidate
          onSubmit={handleSubmit(({ codigo }) => {
            setAviso(null);
            activacion.mutate(codigo);
          })}
        >
          <CampoCodigoTotp id={idCodigo} error={errors.codigo?.message} registro={register('codigo')} />
          {aviso && (
            <Aviso tono="error" enfocar>
              {aviso}
            </Aviso>
          )}
          <div className={estilos.acciones}>
            <Boton type="submit" cargando={activacion.isPending}>
              Activar
            </Boton>
            <Boton variante="enlace" onClick={onCancelar} disabled={activacion.isPending}>
              Cancelar
            </Boton>
          </div>
        </form>
      </li>
    </ol>
  );
}

/**
 * Activar la app autenticadora. Hasta que se confirma con un código no cambia nada: cancelar deja la cuenta como
 * estaba. Un 409 TOTP_YA_ACTIVO (otra pestaña ya la activó) refresca la sesión para mostrar el estado real.
 */
export function ActivacionTotp({ onActivada }: { onActivada: (codigos: string[]) => void }) {
  const cliente = useQueryClient();
  const enrolamiento = useMutation({
    mutationFn: iniciarEnrolamiento,
    onError: (error) => {
      if (error instanceof ErrorApi && error.tipo === 'TOTP_YA_ACTIVO') {
        void cliente.invalidateQueries({ queryKey: CLAVE_SESION });
      }
    },
  });

  if (enrolamiento.data) {
    return <PasosActivacion enrolamiento={enrolamiento.data} onActivada={onActivada} onCancelar={() => enrolamiento.reset()} />;
  }

  let error: string | null = null;
  if (enrolamiento.isError && !sesionTerminada(enrolamiento.error)) {
    error =
      enrolamiento.error instanceof ErrorApi
        ? enrolamiento.error.message
        : 'No pudimos iniciar la activación. Inténtalo de nuevo.';
  }

  return (
    <>
      {error && (
        <Aviso tono="error" enfocar>
          {error}
        </Aviso>
      )}
      <div className={estilos.acciones}>
        <Boton onClick={() => enrolamiento.mutate()} cargando={enrolamiento.isPending}>
          Activar app autenticadora
        </Boton>
      </div>
    </>
  );
}
