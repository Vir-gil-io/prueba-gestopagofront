import estilos from './Registro.module.css';

export interface Pista {
  tono: 'ok' | 'alerta';
  texto: string;
}

/** Comprobaciones en vivo de la CURP o el RFC y el contador de caracteres. */
export function Pistas({ lineas, contador }: { lineas: readonly Pista[]; contador: string }) {
  return (
    <div className={estilos.pistas}>
      <ul className={estilos.lineas} aria-live="polite">
        {lineas.map((linea) => (
          <li key={linea.texto} className={`${estilos.linea} ${estilos[linea.tono]}`}>
            <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
              {linea.tono === 'ok' ? (
                <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              ) : (
                <path
                  d="M8 2l6.5 11.5h-13zM8 6.5v3.2M8 11.6v.4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>
            {linea.texto}
          </li>
        ))}
      </ul>
      <span className={estilos.contador} aria-hidden="true">
        {contador}
      </span>
    </div>
  );
}
