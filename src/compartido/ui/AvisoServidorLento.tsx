'use client';

import { useIsFetching, useIsMutating } from '@tanstack/react-query';
import { useAvisoLento } from '@/compartido/hooks/useAvisoLento';
import estilos from './AvisosGlobales.module.css';

/** El servidor gratuito se duerme; si una petición tarda, se explica la espera en vez de dejar la pantalla quieta. */
export function AvisoServidorLento() {
  const consultas = useIsFetching({ predicate: (consulta) => consulta.meta?.silenciarAvisoLento !== true });
  const mutaciones = useIsMutating({ predicate: (mutacion) => mutacion.meta?.silenciarAvisoLento !== true });
  const lento = useAvisoLento(consultas + mutaciones > 0);
  return (
    <div role="status" className={estilos.region}>
      {lento && (
        <p className={estilos.ficha}>
          <span className={estilos.giro} aria-hidden="true" />
          Despertando el servidor, puede tardar hasta 3 minutos.
        </p>
      )}
    </div>
  );
}
