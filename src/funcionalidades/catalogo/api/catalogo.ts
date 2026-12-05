import type { Grupo, Servicio } from '@/compartido/contrato/catalogo';
import type { Pagina } from '@/compartido/contrato/comun';
import { pedir } from '@/compartido/http/api';

export const TAMANIO_PAGINA = 20;

export interface CriterioConsulta {
  /** Ya recortado; vacío es "sin texto". */
  texto: string;
  grupo: Grupo | null;
  pagina: number;
}

/** Solo se envían los criterios que tienen valor: Spring los combina. */
export function consultarCatalogo(criterio: CriterioConsulta, signal?: AbortSignal): Promise<Pagina<Servicio>> {
  return pedir<Pagina<Servicio>>(
    '/api/productos/consulta',
    {
      texto: criterio.texto || undefined,
      grupo: criterio.grupo ?? undefined,
      pagina: criterio.pagina,
      tamanio: TAMANIO_PAGINA,
    },
    { signal },
  );
}

export function consultarServicio(idServicio: number, signal?: AbortSignal): Promise<Servicio> {
  return pedir<Servicio>('/api/productos/detalle', { idServicio }, { signal });
}
