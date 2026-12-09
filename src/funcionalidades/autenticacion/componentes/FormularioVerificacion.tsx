'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { MetodoSegundoFactor, RespuestaAcceso } from '@/compartido/contrato/autenticacion';
import type { Sesion } from '@/compartido/contrato/comun';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { reemplazarSesion, verificarSegundoFactor } from '../api/autenticacion';
import { destinoSeguro } from '../destino';
import { esquemaCodigo, limpiarCodigo } from '../esquemas/ingreso';
import { borrarVerificacion, useVerificacionGuardada, type EstadoVerificacion } from '../estadoVerificacion';
import estilos from './Autenticacion.module.css';
import { DialogoSesionActiva } from './DialogoSesionActiva';
import { PanelCorreo } from './PanelCorreo';
import { metodoInicial, SelectorMetodo } from './SelectorMetodo';

const DESAFIO_TERMINADO = new Set(['DESAFIO_INVALIDO', 'DESAFIO_BLOQUEADO']);
const VENCIDA = '/ingresar?motivo=VERIFICACION_VENCIDA';

const AYUDAS: Record<MetodoSegundoFactor, string> = {
  TOTP: 'Abre tu app autenticadora y escribe el código que muestra para Ventanilla.',
  CORREO: 'Revisa tu bandeja de entrada y la carpeta de spam.',
  RECUPERACION: 'Lo guardaste al activar la app autenticadora. Cada código sirve una sola vez.',
};

/** Segundo paso del ingreso. Sin una verificación en curso en esta pestaña, regresa a /ingresar. */
export function FormularioVerificacion() {
  const router = useRouter();
  const estado = useVerificacionGuardada();

  useEffect(() => {
    if (estado === null) {
      router.replace('/ingresar');
    }
  }, [estado, router]);

  return estado ? <Verificacion estado={estado} /> : <Esqueleto />;
}

function Verificacion({ estado }: { estado: EstadoVerificacion }) {
  const router = useRouter();
  const [metodo, setMetodo] = useState<MetodoSegundoFactor>(() => metodoInicial(estado.metodos));
  const [sesionActiva, setSesionActiva] = useState<Sesion | null>(null);
  // Marcada por omisión: desmarcarla sirve en computadoras compartidas.
  const [recordar, setRecordar] = useState(true);
  const esRecuperacion = metodo === 'RECUPERACION';
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(esquemaCodigo(metodo)),
    // Solo al verificar: un error al salir del campo empuja la casilla y el botón a mitad del clic, y el clic se pierde
    // (visto en el navegador).
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    defaultValues: { codigo: '' },
  });

  function entrar(acceso: RespuestaAcceso) {
    borrarVerificacion();
    router.replace(destinoSeguro(estado.siguiente, acceso.rol));
  }

  function desafioTerminado() {
    borrarVerificacion();
    router.replace(VENCIDA);
  }

  const verificacion = useMutation({
    mutationFn: verificarSegundoFactor,
    meta: { manejarSesion: false },
    onSuccess: entrar,
    onError: (error) => {
      if (!(error instanceof ErrorApi)) {
        return;
      }
      if (DESAFIO_TERMINADO.has(error.tipo)) {
        desafioTerminado();
      } else if (error.tipo === 'SESION_ACTIVA' && error.sesionActiva) {
        setSesionActiva(error.sesionActiva);
      } else if (error.tipo === 'CODIGO_INVALIDO') {
        setError('codigo', { type: 'server', message: error.message }, { shouldFocus: true });
      }
    },
  });

  const reemplazo = useMutation({
    mutationFn: reemplazarSesion,
    meta: { manejarSesion: false },
    onSuccess: entrar,
    onError: (error) => {
      if (error instanceof ErrorApi && DESAFIO_TERMINADO.has(error.tipo)) {
        desafioTerminado();
      }
    },
  });

  function elegir(nuevo: MetodoSegundoFactor) {
    if (nuevo === metodo) {
      return;
    }
    setMetodo(nuevo);
    verificacion.reset();
    reset({ codigo: '' });
  }

  useEffect(() => {
    setFocus('codigo');
  }, [metodo, setFocus]);

  function cancelarReemplazo() {
    borrarVerificacion();
    router.replace('/ingresar');
  }

  const error = verificacion.error;
  const avisoError =
    error && !(error instanceof ErrorApi && ['CODIGO_INVALIDO', 'SESION_ACTIVA', ...DESAFIO_TERMINADO].includes(error.tipo))
      ? error.message
      : null;
  const campo = register('codigo');

  return (
    <>
      <header className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Confirma que eres tú</h1>
        <p className={estilos.lead}>Es el segundo paso para entrar. Así nadie entra solo con tu contraseña.</p>
      </header>

      {avisoError && (
        <div className={estilos.avisos}>
          <Aviso key={verificacion.submittedAt} tono="error" enfocar>
            {avisoError}
          </Aviso>
        </div>
      )}

      <SelectorMetodo metodos={estado.metodos} elegido={metodo} onElegir={elegir}>
        {estado.metodos.includes('CORREO') && (
          <PanelCorreo
            activo={metodo === 'CORREO'}
            correoEnmascarado={estado.correoEnmascarado}
            envioPrevio={estado.envio}
            onDesafioTerminado={desafioTerminado}
          />
        )}
        <form
          className={estilos.formulario}
          noValidate
          onSubmit={handleSubmit(({ codigo }) =>
            verificacion.mutate({ metodo, codigo, recordarDispositivo: recordar }),
          )}
        >
          <div className={estilos.codigo}>
            <Campo
              id="codigo"
              etiqueta={esRecuperacion ? 'Código de recuperación' : 'Código de 6 dígitos'}
              ayuda={AYUDAS[metodo]}
              error={errors.codigo?.message}
            >
              <input
                type="text"
                inputMode={esRecuperacion ? 'text' : 'numeric'}
                autoComplete={esRecuperacion ? 'off' : 'one-time-code'}
                autoCapitalize={esRecuperacion ? 'characters' : 'off'}
                spellCheck={false}
                maxLength={esRecuperacion ? 14 : 6}
                {...campo}
                onChange={(evento) => {
                  evento.target.value = limpiarCodigo(metodo, evento.target.value);
                  return campo.onChange(evento);
                }}
              />
            </Campo>
          </div>
          <label className={estilos.casilla}>
            <input type="checkbox" checked={recordar} onChange={(evento) => setRecordar(evento.target.checked)} />
            No pedir el código en este dispositivo hasta la medianoche
          </label>
          <div className={estilos.acciones}>
            <Boton type="submit" ancho cargando={verificacion.isPending}>
              Verificar
            </Boton>
            <Link className={estilos.volver} href="/ingresar" onClick={() => borrarVerificacion()}>
              Volver a ingresar mis datos
            </Link>
          </div>
        </form>
      </SelectorMetodo>

      {sesionActiva && (
        <DialogoSesionActiva
          sesion={sesionActiva}
          confirmando={reemplazo.isPending}
          error={reemplazo.error && !(reemplazo.error instanceof ErrorApi && DESAFIO_TERMINADO.has(reemplazo.error.tipo)) ? reemplazo.error.message : null}
          onConfirmar={() => reemplazo.mutate()}
          onCancelar={cancelarReemplazo}
        />
      )}
    </>
  );
}
