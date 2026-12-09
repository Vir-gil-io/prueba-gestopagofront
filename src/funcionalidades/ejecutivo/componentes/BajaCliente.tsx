'use client';

import { useState } from 'react';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Dialogo } from '@/compartido/ui/Dialogo';
import { useBajaCliente } from '../hooks/useBajaCliente';
import estilos from './Ejecutivo.module.css';

interface Props {
  clienteId: number;
  nombre: string;
  activo: boolean;
}

/** Baja lógica con confirmación: el cliente deja de operar, pero no se borra nada. */
export function BajaCliente({ clienteId, nombre, activo }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [hecha, setHecha] = useState(false);
  const baja = useBajaCliente(clienteId);

  let falla: string | null = null;
  if (baja.isError && !sesionTerminada(baja.error)) {
    falla = baja.error instanceof ErrorApi ? baja.error.message : 'No pudimos dar de baja al cliente. Inténtalo de nuevo.';
  }

  const cerrar = () => {
    if (!baja.isPending) {
      baja.reset();
      setAbierto(false);
    }
  };

  const confirmar = () =>
    baja.mutate(undefined, {
      onSuccess: () => {
        setAbierto(false);
        setHecha(true);
      },
    });

  if (!activo) {
    return hecha ? (
      <Aviso tono="exito" enfocar>
        Dimos de baja a {nombre}. Su información y su historial se conservan.
      </Aviso>
    ) : (
      <p className={estilos.descripcion}>Su información y su historial se conservan; solo dejó de operar.</p>
    );
  }

  return (
    <div className={estilos.reinicio}>
      <p className={estilos.descripcion}>
        La baja es lógica: el cliente ya no puede entrar ni operar, pero sus datos, cuentas y movimientos se conservan.
      </p>
      <div className={estilos.acciones}>
        <Boton
          variante="peligro"
          onClick={() => {
            baja.reset();
            setAbierto(true);
          }}
        >
          Dar de baja
        </Boton>
      </div>
      {abierto && (
        <Dialogo
          abierto
          titulo={`¿Dar de baja a ${nombre}?`}
          descripcion="Se cerrará su sesión, ya no podrá entrar y sus cuentas activas quedarán inactivas. Sus datos, cuentas y movimientos se conservan."
          onCerrar={cerrar}
          acciones={
            <>
              <Boton variante="peligro" cargando={baja.isPending} onClick={confirmar}>
                Dar de baja
              </Boton>
              <Boton variante="secundario" onClick={cerrar} disabled={baja.isPending}>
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
