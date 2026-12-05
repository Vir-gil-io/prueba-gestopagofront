import estilos from './IndicadorPasos.module.css';

export interface IndicadorPasosProps {
  pasos: readonly string[];
  /** Índice del paso que se muestra, desde 0. */
  actual: number;
}

/** Barra de avance del registro: un tramo por paso; el actual lleva aria-current="step". */
export function IndicadorPasos({ pasos, actual }: IndicadorPasosProps) {
  return (
    <div className={estilos.indicador}>
      <p className={estilos.cuenta}>
        Paso {actual + 1} de {pasos.length}
      </p>
      <ol className={estilos.pasos} aria-label="Pasos del registro">
        {pasos.map((titulo, indice) => {
          const estado = indice < actual ? 'hecho' : indice === actual ? 'actual' : 'pendiente';
          return (
            <li key={titulo} className={estilos[estado]} aria-current={indice === actual ? 'step' : undefined}>
              <span className={estilos.tramo} aria-hidden="true" />
              <span className={estilos.nombre}>
                {titulo}
                {indice < actual && <span className="solo-lectores"> (completado)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
