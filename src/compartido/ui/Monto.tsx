import { formatearMonto } from '@/compartido/formato/montos';
import estilos from './Monto.module.css';

/** Importe con su valor numérico en <data value>. */
export function Monto({ valor, tamano = 'normal' }: { valor: number; tamano?: 'normal' | 'grande' }) {
  return (
    <data value={String(valor)} className={`${estilos.monto} ${estilos[tamano]}`}>
      {formatearMonto(valor)}
    </data>
  );
}
