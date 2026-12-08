'use client';

import { useRef } from 'react';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { Paginador } from '@/compartido/ui/Paginador';
import { useCriterioCatalogo } from '../criterio';
import { GRUPOS } from '../grupos';
import { useCatalogo } from '../hooks/useCatalogo';
import { FilaServicio } from './FilaServicio';
import estilos from './Catalogo.module.css';

const MENSAJE_ERROR = 'No pudimos cargar el catálogo. Inténtalo de nuevo.';

function resumen(total: number, texto: string, nombreGrupo: string | undefined): string {
  const cantidad = `${total} ${total === 1 ? 'servicio' : 'servicios'}`;
  const conTexto = texto ? ` con «${texto}»` : '';
  const enGrupo = nombreGrupo ? ` en ${nombreGrupo}` : '';
  return `${cantidad}${conTexto}${enGrupo}`;
}

/** Resultados paginados. Al cambiar de página el foco va a la lista, que sigue visible mientras llega la nueva. */
export function ListaServicios() {
  const { consulta, escribiendo, irAPagina } = useCriterioCatalogo();
  const catalogo = useCatalogo(consulta);
  const lista = useRef<HTMLUListElement>(null);
  const nombreGrupo = GRUPOS.find((definicion) => definicion.grupo === consulta.grupo)?.nombre;

  const cambiarPagina = (pagina: number) => {
    irAPagina(pagina);
    lista.current?.focus();
  };

  let estado = '';
  let cuerpo;
  if (catalogo.isPending) {
    cuerpo = <Esqueleto lineas={5} />;
  } else if (catalogo.isError) {
    const mensaje = catalogo.error instanceof ErrorApi ? catalogo.error.message : MENSAJE_ERROR;
    cuerpo = <EstadoError mensaje={mensaje} onReintentar={() => void catalogo.refetch()} />;
  } else if (catalogo.data.contenido.length === 0) {
    estado = 'Sin resultados.';
    cuerpo = (
      <EstadoVacio
        titulo={consulta.texto ? `No encontramos servicios con «${consulta.texto}».` : 'No hay servicios en esta categoría.'}
        descripcion={
          consulta.texto ? 'Prueba con otra palabra o elige una categoría.' : 'Elige otra categoría o busca por nombre.'
        }
      />
    );
  } else {
    const { contenido, totalElementos, totalPaginas } = catalogo.data;
    estado = escribiendo || catalogo.isPlaceholderData ? 'Buscando…' : resumen(totalElementos, consulta.texto, nombreGrupo);
    cuerpo = (
      <>
        <ul
          ref={lista}
          className={estilos.lista}
          aria-label="Servicios"
          aria-busy={catalogo.isPlaceholderData}
          tabIndex={-1}
        >
          {contenido.map((servicio) => (
            <FilaServicio key={servicio.idServicio} servicio={servicio} />
          ))}
        </ul>
        <Paginador pagina={consulta.pagina} totalPaginas={totalPaginas} onCambiar={cambiarPagina} />
      </>
    );
  }

  return (
    <div className={estilos.resultados}>
      <p className={estilos.resumen} role="status">
        {estado}
      </p>
      {cuerpo}
    </div>
  );
}
