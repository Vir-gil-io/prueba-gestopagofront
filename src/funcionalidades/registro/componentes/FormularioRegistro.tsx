'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ComponentType, type FormEvent } from 'react';
import { FormProvider, get, useForm, type FieldErrors, type Path } from 'react-hook-form';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { registrarCliente } from '../api/registro';
import {
  aSolicitudRegistro,
  CAMPOS_REGISTRO,
  esquemaRegistro,
  valoresIniciales,
  type ValoresRegistro,
} from '../esquemas/registro';
import { IndicadorPasos } from './IndicadorPasos';
import { PasoContacto } from './PasoContacto';
import { PasoContrasena } from './PasoContrasena';
import { PasoDomicilio } from './PasoDomicilio';
import { PasoIdentidad } from './PasoIdentidad';
import { PasoTrabajo } from './PasoTrabajo';
import estilos from './Registro.module.css';

interface Paso {
  titulo: string;
  descripcion: string;
  /** Lo que se valida antes de avanzar. */
  campos: readonly Path<ValoresRegistro>[];
  Contenido: ComponentType;
}

const PASOS = [
  {
    titulo: 'Identidad',
    descripcion: 'Escríbelos como aparecen en tu identificación oficial.',
    campos: ['datosPersonales'],
    Contenido: PasoIdentidad,
  },
  {
    titulo: 'Contacto',
    descripcion: 'Con tu correo ingresarás y recibirás tus comprobantes.',
    campos: ['contacto'],
    Contenido: PasoContacto,
  },
  {
    titulo: 'Domicilio',
    descripcion: 'Con tu código postal llenamos el estado, el municipio y la lista de colonias.',
    campos: ['domicilio'],
    Contenido: PasoDomicilio,
  },
  {
    titulo: 'Trabajo',
    descripcion: 'Lo pedimos para conocer el uso que darás a tu cuenta.',
    campos: ['informacionLaboral'],
    Contenido: PasoTrabajo,
  },
  {
    titulo: 'Contraseña',
    descripcion: 'La usarás, junto con un código de verificación, cada vez que ingreses.',
    campos: ['password', 'confirmacion'],
    Contenido: PasoContrasena,
  },
] as const satisfies readonly Paso[];

const TITULOS = PASOS.map((paso) => paso.titulo);
const DUPLICADOS = new Set(['CURP_DUPLICADA', 'RFC_DUPLICADO', 'CORREO_DUPLICADO']);

/** Paso al que pertenece una ruta como `domicilio.colonia` o `password`. */
function pasoDe(campo: string): number {
  const grupo = campo.split('.')[0] ?? '';
  return Math.max(
    0,
    PASOS.findIndex((paso) => paso.campos.some((campo) => campo === grupo)),
  );
}

/** Los mensajes por campo del backend son fragmentos ("no coincide con…"): se muestran como oración. */
function comoOracion(mensaje: string): string {
  const texto = mensaje.trim();
  const conMayuscula = texto.charAt(0).toUpperCase() + texto.slice(1);
  return /[.!?]$/.test(conMayuscula) ? conMayuscula : `${conMayuscula}.`;
}

function erroresDeCampo(error: unknown) {
  return error instanceof ErrorApi ? error.errores.filter(({ campo }) => CAMPOS_REGISTRO.includes(campo)) : [];
}

/**
 * Registro en cinco pasos. Cada paso se valida al avanzar y regresar conserva lo capturado. Los errores del
 * servidor con campo llevan a su paso y enfocan el campo; los demás se muestran arriba.
 */
export function FormularioRegistro() {
  const router = useRouter();
  const formulario = useForm<ValoresRegistro>({
    resolver: zodResolver(esquemaRegistro),
    mode: 'onTouched',
    reValidateMode: 'onChange',
    defaultValues: valoresIniciales(),
    // El foco del primer error se decide con el orden visual (CAMPOS_REGISTRO), no con el de registro.
    shouldFocusError: false,
  });
  const { handleSubmit, trigger, setError, setFocus, getFieldState } = formulario;
  const [paso, setPaso] = useState(0);
  // Qué enfocar después de pintar el paso: un campo con error o el título del paso.
  const [foco, setFoco] = useState<{ campo: Path<ValoresRegistro> | null } | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!foco) {
      return;
    }
    if (foco.campo) {
      setFocus(foco.campo);
    } else {
      titulo.current?.focus();
    }
  }, [foco, setFocus]);

  function irA(destino: number, campo: Path<ValoresRegistro> | null = null) {
    setPaso(destino);
    setFoco({ campo });
  }

  const registro = useMutation({
    mutationFn: registrarCliente,
    meta: { manejarSesion: false },
    onSuccess: () => router.replace('/ingresar?registro=ok'),
    onError: (error) => {
      const conCampo = erroresDeCampo(error);
      for (const { campo, mensaje } of conCampo) {
        setError(campo as Path<ValoresRegistro>, { type: 'server', message: comoOracion(mensaje) });
      }
      const primero = CAMPOS_REGISTRO.find((campo) => conCampo.some((error) => error.campo === campo));
      if (primero) {
        irA(pasoDe(primero), primero as Path<ValoresRegistro>);
      }
    },
  });

  const actual = PASOS[paso] ?? PASOS[0];
  const esUltimo = paso === PASOS.length - 1;
  const errorGeneral = registro.error && erroresDeCampo(registro.error).length === 0 ? registro.error : null;
  const duplicado = errorGeneral instanceof ErrorApi && DUPLICADOS.has(errorGeneral.tipo);

  async function siguiente() {
    if (await trigger(actual.campos)) {
      irA(paso + 1);
      return;
    }
    const primero = CAMPOS_REGISTRO.find((campo) => getFieldState(campo as Path<ValoresRegistro>).error);
    if (primero) {
      setFocus(primero as Path<ValoresRegistro>);
    }
  }

  /** Enfoca el primer error; si quedó en otro paso (por ejemplo, la edad cambió de día), regresa a él. */
  function alFallarValidacion(errores: FieldErrors<ValoresRegistro>) {
    const primero = CAMPOS_REGISTRO.find((campo) => get(errores, campo));
    if (!primero) {
      return;
    }
    if (pasoDe(primero) === paso) {
      setFocus(primero as Path<ValoresRegistro>);
    } else {
      irA(pasoDe(primero), primero as Path<ValoresRegistro>);
    }
  }

  function alEnviar(evento: FormEvent<HTMLFormElement>) {
    if (!esUltimo) {
      evento.preventDefault();
      void siguiente();
      return;
    }
    void handleSubmit((valores) => registro.mutate(aSolicitudRegistro(valores)), alFallarValidacion)(evento);
  }

  return (
    <div data-hoja="ancha">
      <header className={estilos.encabezado}>
        <h1 className={estilos.titulo}>Crea tu cuenta</h1>
        <p className={estilos.lead}>Son cinco pasos. Si regresas a uno anterior, lo que escribiste se conserva.</p>
      </header>

      {errorGeneral && (
        <div className={estilos.avisos}>
          <Aviso key={registro.submittedAt} tono="error" titulo="No pudimos crear tu cuenta" enfocar>
            <p>{errorGeneral.message}</p>
            {duplicado && (
              <p>
                Si ya te registraste antes, <Link href="/ingresar">ingresa con tu cuenta</Link>.
              </p>
            )}
          </Aviso>
        </div>
      )}

      <IndicadorPasos pasos={TITULOS} actual={paso} />

      <FormProvider {...formulario}>
        <form className={estilos.formulario} noValidate onSubmit={alEnviar}>
          <section className={estilos.paso} aria-labelledby="titulo-paso">
            <div className={estilos.cabeceraPaso}>
              <h2 id="titulo-paso" ref={titulo} tabIndex={-1} className={estilos.tituloPaso}>
                {actual.titulo}
              </h2>
              <p className={estilos.descripcion}>{actual.descripcion}</p>
            </div>
            <actual.Contenido />
          </section>

          <div className={estilos.acciones}>
            {paso > 0 && (
              <Boton variante="secundario" className={estilos.anterior} onClick={() => irA(paso - 1)}>
                Anterior
              </Boton>
            )}
            {esUltimo ? (
              <Boton key="crear" type="submit" cargando={registro.isPending || registro.isSuccess}>
                Crear mi cuenta
              </Boton>
            ) : (
              <Boton key="siguiente" type="submit">
                Siguiente
              </Boton>
            )}
          </div>
        </form>
      </FormProvider>

      <p className={estilos.pie}>
        ¿Ya tienes cuenta? <Link href="/ingresar">Ingresa</Link>
      </p>
    </div>
  );
}
