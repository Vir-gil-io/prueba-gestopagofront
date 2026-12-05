'use client';

import { useState } from 'react';
import { Boton } from '@/compartido/ui/Boton';
import { desactivarTotp } from '../api/seguridad';
import { DialogoCodigoTotp } from './DialogoCodigoTotp';

/** Quitar la app pide confirmación con un código actual; los códigos de recuperación dejan de servir. */
export function DesactivacionTotp({ onDesactivada }: { onDesactivada: () => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton variante="secundario" onClick={() => setAbierto(true)}>
        Desactivar app autenticadora
      </Boton>
      {abierto && (
        <DialogoCodigoTotp
          titulo="¿Desactivar la app autenticadora?"
          descripcion="Para confirmar, escribe el código que muestra tu app. Tus códigos de recuperación dejarán de servir y entrarás solo con el código por correo."
          textoConfirmar="Desactivar"
          variante="peligro"
          operacion={desactivarTotp}
          onExito={() => {
            setAbierto(false);
            onDesactivada();
          }}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  );
}
