'use client';

import { useFormContext } from 'react-hook-form';
import type { Servicio } from '@/compartido/contrato/catalogo';
import { formatearMonto } from '@/compartido/formato/montos';
import { sinAcentos } from '@/compartido/formato/texto';
import { MensajeError } from '@/compartido/ui/Campo';
import type { ValoresCompra } from '../esquemas/compra';
import estilos from './Catalogo.module.css';

/**
 * El nombre del producto solo se muestra si dice algo más que el precio: "Telcel $50" o "Recarga $10" sobran
 * junto a "$50.00"; "Paquete 3GB 30 días" no.
 */
export function detalleProducto(nombre: string | null | undefined, precio: number, servicio: string): string | null {
  if (!nombre?.trim()) {
    return null;
  }
  const resto = sinAcentos(nombre)
    .replace(sinAcentos(servicio), '')
    .replace(/recarga|tiempo aire|saldo|mxn|pesos|[$\s.,]/g, '');
  const entero = String(Math.trunc(precio));
  return resto === '' || resto === entero || resto === `${entero}00` ? null : nombre.trim();
}

/**
 * Radios con forma de boleto. En monto fijo cada opción es un monto; en pago de servicio con varios conceptos
 * (Predial, Tenencia…) cada opción es un concepto con su comisión.
 */
export function SelectorMonto({ servicio }: { servicio: Servicio }) {
  const { register, formState } = useFormContext<ValoresCompra>();
  const error = formState.errors.idProducto?.message;
  const conceptos = servicio.tipoFront === 2;
  const campo = register('idProducto');

  return (
    <fieldset
      className={`${estilos.grupoOpciones} ${error ? estilos.grupoConError : ''}`}
      aria-describedby={error ? 'producto-error' : undefined}
    >
      <legend className={estilos.leyendaGrupo}>{conceptos ? '¿Qué vas a pagar?' : 'Elige el monto'}</legend>
      <div className={conceptos ? estilos.conceptos : estilos.montos}>
        {servicio.productos.map((producto) => {
          const detalle = conceptos ? null : detalleProducto(producto.nombreProducto, producto.precio, servicio.servicio);
          return (
            <label key={producto.idProducto} className={estilos.opcionMonto}>
              <input type="radio" value={String(producto.idProducto)} {...campo} />
              {conceptos ? (
                <>
                  <span className={estilos.principal}>{producto.nombreProducto?.trim() || servicio.servicio}</span>{' '}
                  <span className={estilos.secundario}>
                    {producto.precio > 0 ? `Comisión ${formatearMonto(producto.precio)}` : 'Sin comisión'}
                  </span>
                </>
              ) : (
                <>
                  <span className={`${estilos.principal} ${estilos.cifra}`}>{formatearMonto(producto.precio)}</span>
                  {detalle && (
                    <>
                      {' '}
                      <span className={estilos.secundario}>{detalle}</span>
                    </>
                  )}
                </>
              )}
            </label>
          );
        })}
      </div>
      {error && <MensajeError id="producto-error">{error}</MensajeError>}
    </fieldset>
  );
}
