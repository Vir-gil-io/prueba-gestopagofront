'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Dialogo } from '@/compartido/ui/Dialogo';
import { reiniciarSegundoFactor } from '../api/ejecutivo';
import estilos from './Ejecutivo.module.css';

/** Para un cliente que perdió su teléfono y sus códigos: vuelve a entrar con el código por correo. */
export function ReinicioSegundoFactor({ clienteId, nombre }: { clienteId: number; nombre: string }) {
  const [abierto, setAbierto] = useState(false);
  const [hecho, setHecho] = useState(0);
  const reinicio = useMutation({
    mutationFn: () => reiniciarSegundoFactor(clienteId),
    onSuccess: () => {
      setAbierto(false);
      setHecho((veces) => veces + 1);
    },
  });

  let falla: string | null = null;
  if (reinicio.isError && !sesionTerminada(reinicio.error)) {
    falla =
      reinicio.error instanceof ErrorApi
        ? reinicio.error.message
        : 'No pudimos reiniciar el segundo factor. Inténtalo de nuevo.';
  }

  const cerrar = () => {
    if (!reinicio.isPending) {
      reinicio.reset();
      setAbierto(false);
    }
  };

  return (
    <div className={estilos.reinicio}>
      <p className={estilos.descripcion}>
        Úsalo cuando el cliente perdió el teléfono con su app autenticadora y también sus códigos de recuperación.
      </p>
      {hecho > 0 && (
        <Aviso key={hecho} tono="exito" enfocar>
          Reiniciamos el segundo factor de {nombre}.
        </Aviso>
      )}
      <div className={estilos.acciones}>
        <Boton
          variante="secundario"
          onClick={() => {
            reinicio.reset();
            setAbierto(true);
          }}
        >
          Reiniciar segundo factor
        </Boton>
      </div>
      {abierto && (
        <Dialogo
          abierto
          titulo={`¿Reiniciar el segundo factor de ${nombre}?`}
          descripcion={`Se quitará la app autenticadora y los códigos de recuperación de ${nombre} y se cerrará su sesión. Podrá entrar con el código por correo.`}
          onCerrar={cerrar}
          acciones={
            <>
              <Boton variante="peligro" cargando={reinicio.isPending} onClick={() => reinicio.mutate()}>
                Reiniciar
              </Boton>
              <Boton variante="secundario" onClick={cerrar} disabled={reinicio.isPending}>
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
