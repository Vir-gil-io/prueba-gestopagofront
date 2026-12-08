'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import type { CausaVerificacion, EstadoCompra } from '../maquina';
import estilos from './Compra.module.css';

const ESPERA_LARGA_MS = 10_000;

const TEXTO_SEGUNDA_REVISION = 'Aún no encontramos el pago. Lo revisamos de nuevo en unos segundos.';

const TEXTO_VERIFICANDO: Record<CausaVerificacion, string> = {
  TIEMPO_AGOTADO: 'El proveedor tardó demasiado en responder. Estamos revisando si tu pago se registró.',
  SIN_CONEXION: 'Se interrumpió la conexión. Estamos revisando si tu pago se registró.',
  ERROR_SERVIDOR: 'No recibimos una respuesta clara. Estamos revisando si tu pago se registró.',
  RECARGA: 'Tenías un pago en proceso. Estamos revisando si se registró antes de continuar.',
};

/** El aviso de que puede tardar aparece a los 10 s del envío. Cada envío monta su propia instancia. */
function Procesando({ desde }: { desde: number }) {
  const [tardando, setTardando] = useState(() => Date.now() - desde >= ESPERA_LARGA_MS);

  useEffect(() => {
    const resta = ESPERA_LARGA_MS - (Date.now() - desde);
    if (resta <= 0) {
      return undefined;
    }
    const temporizador = setTimeout(() => setTardando(true), resta);
    return () => clearTimeout(temporizador);
  }, [desde]);

  return (
    <div className={estilos.procesando} role="status">
      <span className={estilos.giro} aria-hidden="true" />
      <div>
        <p className={estilos.procesandoTitulo}>Procesando con el proveedor…</p>
        {tardando && <p>Esto puede tardar hasta un minuto. No cierres esta ventana.</p>}
      </div>
    </div>
  );
}

/**
 * Lo que pasa después de "Pagar" mientras no hay un resultado final: procesando, verificando, sin cargo o sin
 * confirmar. Cada estado dice qué pasó y qué puede hacer la persona; "sin confirmar" nunca ofrece pagar de nuevo.
 */
export function EstadoEnvio({ estado, onReintentar }: { estado: EstadoCompra; onReintentar: () => void }) {
  switch (estado.tipo) {
    case 'enviando':
      return <Procesando key={estado.desde} desde={estado.desde} />;
    case 'verificando':
      return (
        <div className={estilos.procesando} role="status">
          <span className={estilos.giro} aria-hidden="true" />
          <p>{estado.segundaRevision ? TEXTO_SEGUNDA_REVISION : TEXTO_VERIFICANDO[estado.causa]}</p>
        </div>
      );
    case 'no_enviada':
      return (
        <div className={estilos.desenlace}>
          <Aviso tono="error" enfocar>
            {estado.mensaje}
          </Aviso>
          <div className={estilos.acciones}>
            {estado.reintentable ? (
              <Boton onClick={onReintentar}>Intentar de nuevo</Boton>
            ) : (
              <Link className={estilos.enlaceAccion} href="/catalogo">
                Volver al catálogo
              </Link>
            )}
          </div>
        </div>
      );
    case 'sin_confirmar':
      return (
        <div className={estilos.desenlace}>
          <Aviso tono="pendiente" enfocar>
            No pudimos confirmar el estado de tu pago. No lo intentes de nuevo todavía: revisa tu historial en unos
            minutos.
          </Aviso>
          <div className={estilos.acciones}>
            <Boton onClick={onReintentar}>Revisar de nuevo</Boton>
            <Link className={estilos.enlaceAccion} href="/historial">
              Ir al historial
            </Link>
          </div>
        </div>
      );
    default:
      return null;
  }
}
