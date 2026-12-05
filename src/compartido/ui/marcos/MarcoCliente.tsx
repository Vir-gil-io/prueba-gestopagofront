'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { pedir } from '@/compartido/http/api';
import { navegarFuera } from '@/compartido/navegacion';
import { dentroDe } from '@/compartido/zonas';
import { AvisoInactividad } from '../AvisoInactividad';
import { Boton } from '../Boton';
import { Emblema } from '../Emblema';
import estilos from './Marco.module.css';

const SECCIONES = [
  { ruta: '/catalogo', nombre: 'Catálogo' },
  { ruta: '/historial', nombre: 'Historial' },
  { ruta: '/seguridad', nombre: 'Seguridad' },
] as const;

/**
 * Marco de la zona del cliente: franja con guilloché, navegación principal y el aviso de inactividad (que
 * también mantiene el latido de la sesión). El contenido de cada página se monta sobre la franja.
 */
export function MarcoCliente({ nombre, children }: { nombre: string; children: ReactNode }) {
  const ruta = usePathname();
  const cierre = useMutation({
    mutationFn: () => pedir<Record<string, never>>('/api/auth/sesion/cierre'),
    onSuccess: () => navegarFuera('/ingresar?motivo=CIERRE'),
  });

  return (
    <div className={estilos.marco}>
      <header className={estilos.encabezado}>
        <div className={estilos.barra}>
          <Link href="/catalogo" className={estilos.marca}>
            <Emblema className={estilos.emblema} />
            Ventanilla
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
        </div>
        <nav className={estilos.navegacion} aria-label="Principal">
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
      </header>
      <main id="contenido" tabIndex={-1} className={estilos.contenido}>
        <div className={estilos.pagina}>{children}</div>
      </main>
      <AvisoInactividad />
    </div>
  );
}
