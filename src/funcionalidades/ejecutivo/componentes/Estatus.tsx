import estilos from './Ejecutivo.module.css';

/** Insignia de estatus: la activa va rellena; las demás, solo con contorno. */
export function Estatus({ texto, activo }: { texto: string; activo: boolean }) {
  return <span className={`${estilos.estatus} ${activo ? estilos.estatusActivo : ''}`}>{texto}</span>;
}
