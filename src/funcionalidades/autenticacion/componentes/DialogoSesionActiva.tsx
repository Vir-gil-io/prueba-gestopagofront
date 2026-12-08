'use client';

import type { Sesion } from '@/compartido/contrato/comun';
import { formatearDiaMes, formatearHora, mismoDia } from '@/compartido/formato/fechas';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Dialogo } from '@/compartido/ui/Dialogo';

export interface DialogoSesionActivaProps {
  sesion: Sesion;
  confirmando: boolean;
  error?: string | null;
  onConfirmar: () => void;
  onCancelar: () => void;
}

/** "Tienes una sesión abierta en la app móvil desde las 10:42 (App Android). ¿Cerrarla y entrar aquí?" */
export function describirSesionActiva(sesion: Sesion, ahora: Date): string {
  const donde = sesion.plataforma === 'MOVIL' ? 'la app móvil' : 'otro navegador';
  const hora = formatearHora(sesion.inicio);
  const desde = mismoDia(sesion.inicio, ahora) ? `desde las ${hora}` : `desde el ${formatearDiaMes(sesion.inicio)} a las ${hora}`;
  const dispositivo = sesion.dispositivo ? ` (${sesion.dispositivo})` : '';
  return `Tienes una sesión abierta en ${donde} ${desde}${dispositivo}.`;
}

/** Solo puede haber una sesión: para entrar aquí hay que cerrar la otra, y se pregunta antes. */
export function DialogoSesionActiva({ sesion, confirmando, error, onConfirmar, onCancelar }: DialogoSesionActivaProps) {
  return (
    <Dialogo
      abierto
      titulo="Ya tienes una sesión abierta"
      descripcion={
        <>
          <p>{describirSesionActiva(sesion, new Date())}</p>
          <p>¿Cerrarla y entrar aquí?</p>
        </>
      }
      onCerrar={() => {
        if (!confirmando) {
          onCancelar();
        }
      }}
      acciones={
        <>
          <Boton onClick={onConfirmar} cargando={confirmando}>
            Cerrar la otra sesión y entrar
          </Boton>
          <Boton variante="secundario" onClick={onCancelar} disabled={confirmando}>
            Cancelar
          </Boton>
        </>
      }
    >
      {error && (
        <Aviso tono="error" enfocar>
          {error}
        </Aviso>
      )}
    </Dialogo>
  );
}
