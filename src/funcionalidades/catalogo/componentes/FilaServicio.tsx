import Link from 'next/link';
import type { Servicio } from '@/compartido/contrato/catalogo';
import { formatearMonto } from '@/compartido/formato/montos';
import { LogoServicio } from '@/compartido/ui/LogoServicio';
import estilos from './Catalogo.module.css';

/** Cuánto cuesta, en una o dos líneas: "3 montos desde $20.00", "Monto $200.00" o "Pago de servicio" y su comisión. */
export function precioDeServicio(servicio: Servicio): string[] {
  if (servicio.tipoFront === 2) {
    const comision = servicio.comision ?? 0;
    return ['Pago de servicio', comision > 0 ? `Comisión ${formatearMonto(comision)}` : 'Sin comisión'];
  }
  if (servicio.tipoFront === 1 && servicio.montoDesde != null) {
    return servicio.cantidadProductos > 1
      ? [`${servicio.cantidadProductos} montos desde ${formatearMonto(servicio.montoDesde)}`]
      : [`Monto ${formatearMonto(servicio.montoDesde)}`];
  }
  return [];
}

/** Una fila de la lista. Un servicio no disponible se ve atenuado, sin enlace y con su etiqueta. */
export function FilaServicio({ servicio }: { servicio: Servicio }) {
  const contenido = (
    <>
      <LogoServicio nombre={servicio.servicio} url={servicio.urlLogo} tamano={40} />
      <span className={estilos.textosFila}>
        <span className={estilos.nombreServicio}>{servicio.servicio}</span>
        {servicio.disponible &&
          precioDeServicio(servicio).map((linea) => (
            <span key={linea} className={estilos.precioServicio}>
              {linea}
            </span>
          ))}
      </span>
    </>
  );

  if (!servicio.disponible) {
    return (
      <li className={`${estilos.fila} ${estilos.noDisponible}`}>
        <div className={estilos.cuerpoFila}>
          {contenido}
          <span className={estilos.etiquetaNoDisponible}>No disponible</span>
        </div>
      </li>
    );
  }

  // Sin precarga: con 20 filas por página serían 40 peticiones al servidor por cada página vista, y el
  // detalle ya se pinta al instante con los datos del catálogo que están en caché.
  return (
    <li className={estilos.fila}>
      <Link href={`/catalogo/${servicio.idServicio}`} className={estilos.cuerpoFila} prefetch={false}>
        {contenido}
        <svg className={estilos.flecha} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    </li>
  );
}
