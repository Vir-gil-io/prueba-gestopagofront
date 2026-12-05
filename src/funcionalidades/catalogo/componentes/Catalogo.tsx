'use client';

import { Buscador } from './Buscador';
import { Categorias } from './Categorias';
import { EncabezadoSaldo } from './EncabezadoSaldo';
import { ListaServicios } from './ListaServicios';
import estilos from './Catalogo.module.css';

/** Pantalla del catálogo: el talón con el saldo y, debajo, búsqueda, categorías y la lista de servicios. */
export function Catalogo() {
  return (
    <div className={estilos.hojaCatalogo}>
      <EncabezadoSaldo />
      <section className={estilos.cuerpoCatalogo} aria-labelledby="titulo-catalogo">
        <h1 id="titulo-catalogo" className={estilos.titulo}>
          ¿Qué quieres pagar?
        </h1>
        <div className={estilos.distribucion}>
          <div className={estilos.filtros}>
            <Buscador />
            <Categorias />
          </div>
          <ListaServicios />
        </div>
      </section>
    </div>
  );
}
