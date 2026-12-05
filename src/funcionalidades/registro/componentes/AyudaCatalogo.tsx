import estilos from './Registro.module.css';

/** Texto de ayuda cuando un catálogo no cargó: deja reintentar sin salir del paso. */
export function AyudaCatalogo({ texto, onReintentar }: { texto: string; onReintentar: () => void }) {
  return (
    <>
      {texto}
      <button type="button" className={estilos.reintentar} onClick={onReintentar}>
        Reintentar
      </button>
    </>
  );
}
