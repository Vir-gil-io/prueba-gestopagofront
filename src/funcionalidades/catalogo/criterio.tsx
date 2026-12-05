'use client';

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Grupo } from '@/compartido/contrato/catalogo';
import { useDiferido } from '@/compartido/hooks/useDiferido';
import type { CriterioConsulta } from './api/catalogo';

const ESPERA_TEXTO_MS = 300;

export interface CriterioCatalogo {
  /** Lo que hay en el buscador, al momento. */
  textoEscrito: string;
  grupo: Grupo | null;
  /** Lo que se consulta: el texto se aplica 300 ms después de la última tecla. */
  consulta: CriterioConsulta;
  /** Hay texto escrito que todavía no se consulta. */
  escribiendo: boolean;
  escribir(texto: string): void;
  /** Elige la categoría; pulsar la que ya está elegida quita el filtro. */
  alternarGrupo(grupo: Grupo): void;
  irAPagina(numero: number): void;
}

/** La página se recuerda junto con el texto y la categoría para los que se eligió. */
interface PaginaElegida {
  numero: number;
  texto: string;
  grupo: Grupo | null;
}

const Contexto = createContext<CriterioCatalogo | null>(null);

/**
 * Guarda la búsqueda del catálogo. Vive en el layout de /catalogo, así que al abrir un servicio y regresar se
 * conservan el texto, la categoría y la página (y la consulta sale del caché).
 */
export function ProveedorCriterioCatalogo({ children }: { children: ReactNode }) {
  const [textoEscrito, setTextoEscrito] = useState('');
  const [grupo, setGrupo] = useState<Grupo | null>(null);
  const [pagina, setPagina] = useState<PaginaElegida>({ numero: 0, texto: '', grupo: null });
  const texto = useDiferido(textoEscrito.trim(), ESPERA_TEXTO_MS);
  // Otro texto u otra categoría vuelven a la primera página sin un render intermedio (ni una consulta de más).
  const numero = pagina.texto === texto && pagina.grupo === grupo ? pagina.numero : 0;

  const valor = useMemo<CriterioCatalogo>(
    () => ({
      textoEscrito,
      grupo,
      consulta: { texto, grupo, pagina: numero },
      escribiendo: textoEscrito.trim() !== texto,
      escribir: setTextoEscrito,
      alternarGrupo: (elegido) => setGrupo((actual) => (actual === elegido ? null : elegido)),
      irAPagina: (nuevo) => setPagina({ numero: nuevo, texto, grupo }),
    }),
    [textoEscrito, grupo, texto, numero],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useCriterioCatalogo(): CriterioCatalogo {
  const valor = useContext(Contexto);
  if (!valor) {
    throw new Error('useCriterioCatalogo necesita ProveedorCriterioCatalogo');
  }
  return valor;
}
