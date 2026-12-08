import estilos from './Estados.module.css';

/** Marcador de carga. Los lectores de pantalla oyen "Cargando…". */
export function Esqueleto({ lineas = 3 }: { lineas?: number }) {
  return (
    <div className={estilos.esqueleto} role="status">
      <span className="solo-lectores">Cargando…</span>
      {Array.from({ length: lineas }, (_, indice) => (
        <span key={indice} className={estilos.linea} aria-hidden="true" />
      ))}
    </div>
  );
}
