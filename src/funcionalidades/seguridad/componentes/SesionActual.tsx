'use client';

import { useMutation } from '@tanstack/react-query';
import { useId } from 'react';
import { INACTIVIDAD_MS } from '@/compartido/config';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { useLatidoSesion } from '@/compartido/hooks/useLatidoSesion';
import { navegarFuera } from '@/compartido/navegacion';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { cerrarSesion } from '../../autenticacion/api/autenticacion';
import estilos from './Seguridad.module.css';

/**
 * La sesión que el servidor tiene abierta para este usuario: dónde, desde qué dispositivo, cuándo empezó y cuándo
 * se cierra a más tardar. Es la misma consulta que el latido, así que no agrega peticiones.
 */
export function SesionActual() {
  const idTitulo = useId();
  const { sesion } = useLatidoSesion();
  const cierre = useMutation({
    mutationFn: cerrarSesion,
    onSuccess: () => navegarFuera('/ingresar?motivo=CIERRE'),
  });

  return (
    <section className={estilos.seccion} aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className={estilos.tituloSeccion}>
        Sesión actual
      </h2>
      <p className={estilos.descripcion}>
        Tu cuenta solo puede tener una sesión abierta. Si entras desde otro dispositivo, te pediremos cerrar esta.
        Se cierra sola tras {INACTIVIDAD_MS / 60_000} minutos sin actividad.
      </p>
      {sesion ? (
        <dl className={estilos.datosSesion}>
          <div>
            <dt>Dónde</dt>
            <dd>{sesion.plataforma === 'MOVIL' ? 'App móvil' : 'Navegador web'}</dd>
          </div>
          <div>
            <dt>Dispositivo</dt>
            <dd>{sesion.dispositivo ?? 'Sin nombre'}</dd>
          </div>
          <div>
            <dt>Inicio</dt>
            <dd>{formatearFechaHora(sesion.inicio)}</dd>
          </div>
          <div>
            <dt>Se cierra a más tardar</dt>
            <dd>{formatearFechaHora(sesion.expiraMaximo)}</dd>
          </div>
        </dl>
      ) : (
        <Esqueleto lineas={3} />
      )}
      {cierre.isError && (
        <Aviso tono="error">No pudimos cerrar tu sesión. Revisa tu conexión e inténtalo de nuevo.</Aviso>
      )}
      <div className={estilos.acciones}>
        <Boton variante="secundario" onClick={() => cierre.mutate()} cargando={cierre.isPending || cierre.isSuccess}>
          Cerrar esta sesión
        </Boton>
      </div>
    </section>
  );
}
