'use client';

import { useMutation } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { EnvioCodigo } from '@/compartido/contrato/autenticacion';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { enviarCodigoCorreo } from '../api/autenticacion';
import { anotarEnvioCorreo, type EstadoVerificacion } from '../estadoVerificacion';
import { minutosYSegundos, useCuentaRegresiva } from '../hooks/useCuentaRegresiva';
import { MENSAJE_ESPERA_PRIMER_ENVIO } from '../mensajes';
import estilos from './Autenticacion.module.css';

const DESAFIO_TERMINADO = new Set(['DESAFIO_INVALIDO', 'DESAFIO_BLOQUEADO']);

export interface PanelCorreoProps {
  /** El correo es el método elegido. La primera vez que lo es, se envía el código. */
  activo: boolean;
  correoEnmascarado: string;
  /** El código que este ingreso ya recibió antes de recargar la página, si lo hay. */
  envioPrevio?: EstadoVerificacion['envio'];
  onDesafioTerminado: () => void;
}

/** El envío anterior, si su código sigue vigente: lo que falta para que venza y para poder reenviar. */
function envioVigente(previo: EstadoVerificacion['envio'], ahora: number): { envio: EnvioCodigo; reenviarEn: number } | null {
  if (!previo) {
    return null;
  }
  const transcurridos = Math.floor((ahora - previo.enviadoEn) / 1_000);
  const restante = previo.expiraEn - transcurridos;
  if (transcurridos < 0 || restante <= 0) {
    return null;
  }
  return {
    envio: { reenviarEnSegundos: previo.reenviarEnSegundos, expiraEn: restante, correoEnmascarado: previo.correoEnmascarado },
    reenviarEn: Math.max(0, previo.reenviarEnSegundos - transcurridos),
  };
}

/** Envío y reenvío del código por correo, con la espera que marca el servidor. */
export function PanelCorreo({ activo, correoEnmascarado, envioPrevio, onDesafioTerminado }: PanelCorreoProps) {
  // Solo al montar: después, cada envío exitoso lo actualiza aquí y en sessionStorage.
  const [previo] = useState(() => envioVigente(envioPrevio, Date.now()));
  const cuenta = useCuentaRegresiva(previo?.reenviarEn ?? 0);
  const [enviado, setEnviado] = useState<EnvioCodigo | null>(previo?.envio ?? null);
  // El primer envío topó con la espera: al terminarla se envía solo, una vez.
  const [primerEnvioEnEspera, setPrimerEnvioEnEspera] = useState(false);
  // Con un código vigente de este ingreso no se pide otro al recargar.
  const yaPedido = useRef(previo !== null);
  const envioAutomatico = useRef(false);

  const envio = useMutation({
    mutationFn: enviarCodigoCorreo,
    meta: { manejarSesion: false },
    onSuccess: (respuesta) => {
      anotarEnvioCorreo(respuesta, Date.now());
      setEnviado(respuesta);
      setPrimerEnvioEnEspera(false);
      cuenta.reiniciar(respuesta.reenviarEnSegundos);
    },
    onError: (error) => {
      if (error instanceof ErrorApi && DESAFIO_TERMINADO.has(error.tipo)) {
        onDesafioTerminado();
        return;
      }
      if (error instanceof ErrorApi && error.reintentarEnSegundos !== undefined) {
        cuenta.reiniciar(error.reintentarEnSegundos);
        if (error.tipo === 'ESPERA_REENVIO' && enviado === null) {
          envioAutomatico.current = false;
          setPrimerEnvioEnEspera(true);
        }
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

  useEffect(() => {
    if (activo && primerEnvioEnEspera && cuenta.restante === 0 && !envioAutomatico.current) {
      envioAutomatico.current = true;
      enviar();
    }
  }, [activo, primerEnvioEnEspera, cuenta.restante, enviar]);

  const error = envio.error;
  // Una espera (429) no es una falla: el código anterior sigue sirviendo.
  const esEspera = error instanceof ErrorApi && error.status === 429;
  const destino = enviado?.correoEnmascarado ?? correoEnmascarado;
  const minutos = enviado ? Math.max(1, Math.round(enviado.expiraEn / 60)) : 0;
  // "Reenviar" solo cuando este ingreso ya recibió un código.
  const verbo = enviado ? 'Reenviar código' : 'Enviar código';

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
      {primerEnvioEnEspera ? (
        <Aviso tono="pendiente">{MENSAJE_ESPERA_PRIMER_ENVIO}</Aviso>
      ) : (
        error && (
          <Aviso key={envio.submittedAt} tono={esEspera ? 'pendiente' : 'error'}>
            {error.message}
          </Aviso>
        )
      )}
      <div>
        <Boton
          variante="enlace"
          disabled={cuenta.restante > 0}
          cargando={envio.isPending}
          onClick={() => enviar()}
        >
          {cuenta.restante > 0 ? `${verbo} en ${minutosYSegundos(cuenta.restante)}` : verbo}
        </Boton>
      </div>
    </div>
  );
}
