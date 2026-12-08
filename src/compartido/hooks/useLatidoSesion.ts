'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { cierreDeSesion, type CausaCierre } from '@/compartido/cierreSesion';
import { AVISO_INACTIVIDAD_MS, LATIDO_MS } from '@/compartido/config';
import type { SesionConTotp } from '@/compartido/contrato/autenticacion';
import { pedir } from '@/compartido/http/api';
import { CLAVE_SESION } from '@/compartido/http/clienteConsultas';

const UN_SEGUNDO = 1_000;

export interface LatidoSesion {
  sesion: SesionConTotp | null;
  /** Milisegundos antes de que Spring cierre la sesión; `null` mientras no se conoce. */
  restanteMs: number | null;
  /** Por qué cerrará: sin uso (se evita con "Seguir aquí") o por llegar a la duración máxima (no se puede alargar). */
  causa: CausaCierre | null;
  /** Registra actividad en el servidor y vuelve a consultar la sesión. */
  seguirAqui(): Promise<void>;
  registrandoActividad: boolean;
}

/**
 * Consulta la sesión cada minuto con la pestaña visible, y de inmediato al volver a verla. Quien lo use comparte
 * la misma consulta, y un 401 pasa por el manejador global, así que una sesión reemplazada se nota en menos de
 * un minuto. El latido no cuenta como actividad en Spring.
 */
export function useLatidoSesion(): LatidoSesion {
  const clienteConsultas = useQueryClient();
  const consulta = useQuery({
    queryKey: CLAVE_SESION,
    queryFn: ({ signal }) => pedir<SesionConTotp>('/api/auth/sesion/consulta', undefined, { signal }),
    refetchInterval: LATIDO_MS,
    refetchIntervalInBackground: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    meta: { silenciarAvisoLento: true },
  });
  const actividad = useMutation({
    mutationFn: () => pedir<Record<string, never>>('/api/auth/sesion/actividad'),
    onSuccess: () => clienteConsultas.invalidateQueries({ queryKey: CLAVE_SESION }),
    meta: { silenciarAvisoLento: true },
  });

  // `reloj` solo avanza con temporizadores: el render usa el mayor entre él y el momento de la última respuesta.
  const [reloj, setReloj] = useState(0);
  const proximoCierre = cierreDeSesion(consulta.data);
  const cierre = proximoCierre?.en ?? null;
  const ahora = Math.max(reloj, consulta.dataUpdatedAt);
  const restanteMs = cierre === null ? null : Math.max(0, cierre - ahora);

  const enAviso = restanteMs !== null && restanteMs <= AVISO_INACTIVIDAD_MS;
  const vencida = restanteMs === 0;

  useEffect(() => {
    if (cierre === null) {
      return undefined;
    }
    const faltan = cierre - Date.now();
    if (faltan <= 0) {
      // Ya venció en el reloj local: se pregunta al servidor, que responde 401 SESION_EXPIRADA si es así.
      void clienteConsultas.invalidateQueries({ queryKey: CLAVE_SESION });
      return undefined;
    }
    if (faltan > AVISO_INACTIVIDAD_MS) {
      // Lejos del aviso basta un temporizador hasta que falten dos minutos.
      const id = setTimeout(() => setReloj(Date.now()), faltan - AVISO_INACTIVIDAD_MS);
      return () => clearTimeout(id);
    }
    // Durante el aviso, la cuenta regresiva avanza cada segundo.
    const id = setInterval(() => setReloj(Date.now()), UN_SEGUNDO);
    return () => clearInterval(id);
  }, [cierre, enAviso, vencida, clienteConsultas]);

  return {
    sesion: consulta.data ?? null,
    restanteMs,
    causa: proximoCierre?.causa ?? null,
    seguirAqui: async () => {
      await actividad.mutateAsync();
    },
    registrandoActividad: actividad.isPending,
  };
}
