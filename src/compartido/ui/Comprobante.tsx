import type { ReactNode } from 'react';
import estilos from './Comprobante.module.css';

export type EstadoComprobante = 'APLICADA' | 'RECHAZADA' | 'EN VERIFICACIÓN';

export interface FilaComprobante {
  etiqueta: string;
  valor: ReactNode;
  /** Autorización, referencia o importe: se muestran con la fuente de datos. */
  datos?: boolean;
}

const CLASE_SELLO: Record<EstadoComprobante, string> = {
  APLICADA: 'aplicada',
  RECHAZADA: 'rechazada',
  'EN VERIFICACIÓN': 'verificacion',
};

/** Comprobante en "papel de seguridad": encabezado con guilloché, sello girado y borde inferior dentado. */
export function Comprobante({
  estado,
  filas,
  titulo = 'Comprobante de pago',
  children,
}: {
  estado: EstadoComprobante;
  filas: FilaComprobante[];
  titulo?: string;
  children?: ReactNode;
}) {
  return (
    <div className={estilos.marco}>
      <article className={estilos.comprobante} aria-label={titulo}>
        <header className={estilos.encabezado}>
          <p className={estilos.titulo}>{titulo}</p>
          <p className={`${estilos.sello} ${estilos[CLASE_SELLO[estado]]}`} data-estado={estado}>
            {estado}
          </p>
        </header>
        <dl className={estilos.filas}>
          {filas.map((fila) => (
            <div key={fila.etiqueta} className={estilos.fila}>
              <dt>{fila.etiqueta}</dt>
              <dd className={fila.datos ? estilos.datos : undefined}>{fila.valor}</dd>
            </div>
          ))}
        </dl>
        {children && <div className={estilos.extra}>{children}</div>}
      </article>
    </div>
  );
}
