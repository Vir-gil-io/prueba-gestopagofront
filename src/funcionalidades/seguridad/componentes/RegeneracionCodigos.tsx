'use client';

import { useState } from 'react';
import { Boton } from '@/compartido/ui/Boton';
import { regenerarCodigos } from '../api/seguridad';
import { DialogoCodigoTotp } from './DialogoCodigoTotp';

/** Diez códigos nuevos, confirmados con un código actual de la app; los anteriores dejan de servir. */
export function RegeneracionCodigos({ onCodigos }: { onCodigos: (codigos: string[]) => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton variante="secundario" onClick={() => setAbierto(true)}>
        Generar códigos nuevos
      </Boton>
      {abierto && (
        <DialogoCodigoTotp
          titulo="¿Generar códigos nuevos?"
          descripcion="Para confirmar, escribe el código que muestra tu app. Los códigos de recuperación que tienes ahora dejarán de servir."
          textoConfirmar="Generar"
          operacion={regenerarCodigos}
          onExito={(datos) => {
            setAbierto(false);
            onCodigos(datos.codigos);
          }}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}
