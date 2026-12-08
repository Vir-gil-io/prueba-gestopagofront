'use client';

import { useCriterioCatalogo } from '../criterio';
import { GRUPOS, PictogramaGrupo } from '../grupos';
import estilos from './Catalogo.module.css';

/** Seis botones de alternar: el elegido invierte su pictograma; pulsarlo de nuevo quita el filtro. */
export function Categorias() {
  const { grupo, alternarGrupo } = useCriterioCatalogo();
  return (
    <div role="group" aria-label="Categorías" className={estilos.categorias}>
      {GRUPOS.map((definicion) => (
        <button
          key={definicion.grupo}
          type="button"
          className={estilos.categoria}
          aria-pressed={grupo === definicion.grupo}
          onClick={() => alternarGrupo(definicion.grupo)}
        >
          <span className={estilos.sello}>
            <PictogramaGrupo trazos={definicion.trazos} className={estilos.pictograma} />
          </span>
          <span className={estilos.nombreCategoria}>{definicion.nombre}</span>
        </button>
      ))}
    </div>
  );
}
