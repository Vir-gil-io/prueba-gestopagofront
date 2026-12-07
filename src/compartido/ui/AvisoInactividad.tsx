'use client';

import { useState } from 'react';
import type { CausaCierre } from '@/compartido/cierreSesion';
import { AVISO_INACTIVIDAD_MS, DURACION_MAXIMA_MS } from '@/compartido/config';
import { useLatidoSesion } from '@/compartido/hooks/useLatidoSesion';
import { Boton } from './Boton';
import estilos from './AvisosGlobales.module.css';

const HORAS_MAXIMAS = DURACION_MAXIMA_MS / 3_600_000;

function minutosYSegundos(ms: number): string {
  const segundos = Math.ceil(ms / 1_000);
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

/** Texto para lectores de pantalla: cambia por minuto, no por segundo, para no interrumpir a cada tic. */
function aviso(ms: number, causa: CausaCierre): string {
  const plazo = ms > 60_000 ? 'menos de 2 minutos' : 'menos de 1 minuto';
  return causa === 'LIMITE'
    ? `Tu sesión llega a su límite de ${HORAS_MAXIMAS} horas en ${plazo}.`
    : `Tu sesión se cerrará en ${plazo} por inactividad.`;
}

/**
 * Se monta en los marcos de las zonas con sesión. Avisa dos minutos antes de que Spring cierre la sesión: por
 * inactividad ofrece "Seguir aquí"; por la duración máxima solo avisa, porque ese plazo no se puede alargar.
 */
export function AvisoInactividad() {
  const { restanteMs, causa, seguirAqui, registrandoActividad } = useLatidoSesion();
  const [fallo, setFallo] = useState(false);
  const visible = restanteMs !== null && causa !== null && restanteMs <= AVISO_INACTIVIDAD_MS;

  const continuar = async () => {
    setFallo(false);
    try {
      await seguirAqui();
    } catch {
      // Si la sesión ya terminó, el manejador global lleva a /ingresar; si no, se deja reintentar.
      setFallo(true);
    }
  };

  return (
    <>
      <div role="status" className="solo-lectores">
        {visible && aviso(restanteMs, causa)}
      </div>
      {visible && causa === 'LIMITE' && (
        <section className={estilos.barra} aria-label="Aviso de fin de sesión">
          <div className={estilos.barraContenido}>
            <p className={estilos.mensaje} aria-hidden="true">
              Tu sesión llega a su límite de {HORAS_MAXIMAS} horas en{' '}
              <span className={estilos.tiempo}>{minutosYSegundos(restanteMs)}</span>. Después tendrás que ingresar de
              nuevo.
            </p>
          </div>
        </section>
      )}
      {visible && causa === 'INACTIVIDAD' && (
        <section className={estilos.barra} aria-label="Aviso de inactividad">
          <div className={estilos.barraContenido}>
            <p className={estilos.mensaje} aria-hidden="true">
              Tu sesión se cerrará en <span className={estilos.tiempo}>{minutosYSegundos(restanteMs)}</span> por
              inactividad.
            </p>
            <Boton onClick={continuar} cargando={registrandoActividad}>
              Seguir aquí
            </Boton>
            {fallo && (
              <p className={estilos.falla} role="alert">
                No pudimos confirmar tu actividad. Inténtalo de nuevo.
              </p>
            )}
          </div>
        </section>
      )}
    </>
  );
}
