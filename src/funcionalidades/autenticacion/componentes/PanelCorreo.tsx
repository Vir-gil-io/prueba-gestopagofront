'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { EnvioCodigo } from '@/compartido/contrato/autenticacion';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { enviarCodigoCorreo } from '../api/autenticacion';
import { minutosYSegundos, useCuentaRegresiva } from '../hooks/useCuentaRegresiva';
import estilos from './Autenticacion.module.css';

const DESAFIO_TERMINADO = new Set(['DESAFIO_INVALIDO', 'DESAFIO_BLOQUEADO']);

export interface PanelCorreoProps {
  /** El correo es el método elegido. La primera vez que lo es, se envía el código. */
  activo: boolean;
  correoEnmascarado: string;
  onDesafioTerminado: () => void;
}

/** Envío y reenvío del código por correo, con la espera que marca el servidor. */
export function PanelCorreo({ activo, correoEnmascarado, onDesafioTerminado }: PanelCorreoProps) {
  const cuenta = useCuentaRegresiva(0);
  const [enviado, setEnviado] = useState<EnvioCodigo | null>(null);
  const yaPedido = useRef(false);

  const envio = useMutation({
    mutationFn: enviarCodigoCorreo,
    meta: { manejarSesion: false },
    onSuccess: (respuesta) => {
      setEnviado(respuesta);
      cuenta.reiniciar(respuesta.reenviarEnSegundos);
    },
    onError: (error) => {
      if (error instanceof ErrorApi && DESAFIO_TERMINADO.has(error.tipo)) {
        onDesafioTerminado();
        return;
      }
      if (error instanceof ErrorApi && error.reintentarEnSegundos !== undefined) {
        cuenta.reiniciar(error.reintentarEnSegundos);
      }
    },
  });
  const { mutate: enviar } = envio;

  useEffect(() => {
    if (activo && !yaPedido.current) {
      yaPedido.current = true;
      enviar();
    }
  }, [activo, enviar]);

  const error = envio.error;
  // Una espera (429) no es una falla: el código anterior sigue sirviendo.
  const esEspera = error instanceof ErrorApi && error.status === 429;
  const destino = enviado?.correoEnmascarado ?? correoEnmascarado;
  const minutos = enviado ? Math.max(1, Math.round(enviado.expiraEn / 60)) : 0;

  return (
    <div className={estilos.envio} hidden={!activo}>
      <p role="status">
        {envio.isPending && !enviado && (
          <>
            Enviando un código a <span className={estilos.correo}>{destino}</span>…
          </>
        )}
        {enviado && (
          <>
            Enviamos un código a <span className={estilos.correo}>{destino}</span>. Vence en {minutos}{' '}
            {minutos === 1 ? 'minuto' : 'minutos'}.
          </>
        )}
      </p>
      {error && (
        <Aviso key={envio.submittedAt} tono={esEspera ? 'pendiente' : 'error'}>
          {error.message}
        </Aviso>
      )}
      <div>
        <Boton
          variante="enlace"
          disabled={cuenta.restante > 0}
          cargando={envio.isPending}
          onClick={() => enviar()}
        >
          {cuenta.restante > 0 ? `Reenviar código en ${minutosYSegundos(cuenta.restante)}` : 'Reenviar código'}
        </Boton>
      </div>
    </div>
  );
}
