'use client';

import { useState } from 'react';
import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Dialogo } from '@/compartido/ui/Dialogo';
import { useBajaCliente } from '../hooks/useBajaCliente';
import { useReactivacionCliente, type ResultadoReactivacion } from '../hooks/useReactivacionCliente';
import estilos from './Ejecutivo.module.css';

interface Props {
  clienteId: number;
  nombre: string;
  activo: boolean;
}

type Accion = 'baja' | 'reactivacion';

interface Resultado {
  tono: 'exito' | 'pendiente';
  texto: string;
  clave: number;
}

const LISTA = new Intl.ListFormat('es', { type: 'conjunction' });

function textoReactivacion(nombre: string, { reactivadas, pendientes }: ResultadoReactivacion): Pick<Resultado, 'tono' | 'texto'> {
  if (pendientes === null) {
    return { tono: 'pendiente', texto: `Reactivamos a ${nombre}, pero no pudimos revisar sus cuentas; pueden seguir inactivas.` };
  }
  if (pendientes.length > 0) {
    const cuentas = LISTA.format(pendientes.map((numero) => enmascararFinal(numero)));
    const texto =
      pendientes.length === 1
        ? `Reactivamos a ${nombre}, pero la cuenta ${cuentas} sigue inactiva.`
        : `Reactivamos a ${nombre}, pero las cuentas ${cuentas} siguen inactivas.`;
    return { tono: 'pendiente', texto };
  }
  if (reactivadas === 0) {
    return { tono: 'exito', texto: `Reactivamos a ${nombre}.` };
  }
  return {
    tono: 'exito',
    texto: reactivadas === 1 ? `Reactivamos a ${nombre} y su cuenta.` : `Reactivamos a ${nombre} y sus ${reactivadas} cuentas.`,
  };
}

const TEXTOS: Record<Accion, { titulo: (nombre: string) => string; descripcion: string; boton: string }> = {
  baja: {
    titulo: (nombre) => `¿Dar de baja a ${nombre}?`,
    descripcion:
      'Se cerrará su sesión, ya no podrá entrar y sus cuentas activas quedarán inactivas. Sus datos, cuentas y movimientos se conservan.',
    boton: 'Dar de baja',
  },
  reactivacion: {
    titulo: (nombre) => `¿Reactivar a ${nombre}?`,
    descripcion:
      'Podrá volver a entrar con su misma contraseña y sus cuentas inactivas volverán a estar activas. Las cuentas bloqueadas o canceladas no cambian.',
    boton: 'Reactivar',
  },
};

/** Baja lógica y reactivación con confirmación: nada se borra, el cliente solo deja de operar o vuelve a hacerlo. */
export function EstatusCliente({ clienteId, nombre, activo }: Props) {
  const [accion, setAccion] = useState<Accion | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const baja = useBajaCliente(clienteId);
  const reactivacion = useReactivacionCliente(clienteId);
  const operacion = accion === 'reactivacion' ? reactivacion : baja;

  let falla: string | null = null;
  if (operacion.isError && !sesionTerminada(operacion.error)) {
    falla =
      operacion.error instanceof ErrorApi
        ? operacion.error.message
        : 'No pudimos completar la operación. Inténtalo de nuevo.';
  }

  const terminar = ({ tono, texto }: Pick<Resultado, 'tono' | 'texto'>) => {
    setAccion(null);
    setResultado((anterior) => ({ tono, texto, clave: (anterior?.clave ?? 0) + 1 }));
  };

  const abrir = (siguiente: Accion) => {
    baja.reset();
    reactivacion.reset();
    setAccion(siguiente);
  };

  const cerrar = () => {
    if (!operacion.isPending) {
      operacion.reset();
      setAccion(null);
    }
  };

  const confirmar = () => {
    if (accion === 'reactivacion') {
      reactivacion.mutate(undefined, { onSuccess: (datos) => terminar(textoReactivacion(nombre, datos)) });
    } else {
      baja.mutate(undefined, {
        onSuccess: () => terminar({ tono: 'exito', texto: `Dimos de baja a ${nombre}. Su información y su historial se conservan.` }),
      });
    }
  };

  let descripcion: string | null = null;
  if (activo) {
    descripcion = 'La baja es lógica: el cliente ya no puede entrar ni operar, pero sus datos, cuentas y movimientos se conservan.';
  } else if (!resultado) {
    descripcion = 'Su información y su historial se conservan; solo dejó de operar.';
  }

  return (
    <div className={estilos.reinicio}>
      {resultado && (
        <Aviso key={resultado.clave} tono={resultado.tono} enfocar>
          {resultado.texto}
        </Aviso>
      )}
      {descripcion && <p className={estilos.descripcion}>{descripcion}</p>}
      <div className={estilos.acciones}>
        {activo ? (
          <Boton variante="peligro" onClick={() => abrir('baja')}>
            Dar de baja
          </Boton>
        ) : (
          <Boton onClick={() => abrir('reactivacion')}>Reactivar</Boton>
        )}
      </div>
      {accion && (
        <Dialogo
          abierto
          titulo={TEXTOS[accion].titulo(nombre)}
          descripcion={TEXTOS[accion].descripcion}
          onCerrar={cerrar}
          acciones={
            <>
              <Boton
                variante={accion === 'baja' ? 'peligro' : 'principal'}
                cargando={operacion.isPending}
                onClick={confirmar}
              >
                {TEXTOS[accion].boton}
              </Boton>
              <Boton variante="secundario" onClick={cerrar} disabled={operacion.isPending}>
                Cancelar
              </Boton>
            </>
          }
        >
          {falla && (
            <Aviso tono="error" enfocar>
              {falla}
            </Aviso>
          )}
        </Dialogo>
      )}
    </div>
  );
}
