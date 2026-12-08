'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useCerrarSesion } from '@/compartido/hooks/useCerrarSesion';
import { dentroDe } from '@/compartido/zonas';
import { AvisoInactividad } from '../AvisoInactividad';
import { Boton } from '../Boton';
import { Emblema } from '../Emblema';
import estilos from './MarcoEjecutivo.module.css';

const SECCIONES = [
  { ruta: '/ejecutivo/clientes', nombre: 'Clientes' },
  { ruta: '/ejecutivo/abonos', nombre: 'Abonos realizados' },
  { ruta: '/seguridad', nombre: 'Seguridad' },
] as const;

/**
 * Marco del panel del ejecutivo: franja con guilloché y navegación lateral en escritorio, que en pantallas de
 * menos de 768 px pasa a una barra bajo la franja. Monta el aviso de inactividad, que mantiene el latido.
 */
export function MarcoEjecutivo({ nombre, children }: { nombre: string; children: ReactNode }) {
  const ruta = usePathname();
  const cierre = useCerrarSesion();

  return (
    <div className={estilos.marco}>
      <header className={estilos.encabezado}>
        <Link href="/ejecutivo/clientes" className={estilos.marca}>
          <Emblema className={estilos.emblema} />
          Ventanilla
          <span className={estilos.rol}>Ejecutivo</span>
        </Link>
        <div className={estilos.usuario}>
          <span className={estilos.nombre}>{nombre}</span>
          <Boton
            variante="secundario"
            className={estilos.salir}
            onClick={() => cierre.mutate()}
            cargando={cierre.isPending || cierre.isSuccess}
          >
            Cerrar sesión
          </Boton>
        </div>
        {cierre.isError && (
          <p className={estilos.falla} role="alert">
            No pudimos cerrar tu sesión. Revisa tu conexión e inténtalo de nuevo.
          </p>
        )}
      </header>
      <div className={estilos.cuerpo}>
        <nav className={estilos.lateral} aria-label="Panel del ejecutivo">
          <ul>
            {SECCIONES.map((seccion) => (
              <li key={seccion.ruta}>
                <Link href={seccion.ruta} aria-current={dentroDe(ruta, seccion.ruta) ? 'page' : undefined}>
                  {seccion.nombre}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main id="contenido" tabIndex={-1} className={estilos.contenido}>
          {children}
        </main>
      </div>
      <AvisoInactividad />
    </div>
  );
}
