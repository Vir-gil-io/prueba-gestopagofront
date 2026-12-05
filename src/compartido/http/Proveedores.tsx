'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { AvisoServidorLento } from '@/compartido/ui/AvisoServidorLento';
import { AvisoSinConexion } from '@/compartido/ui/AvisoSinConexion';
import estilos from '@/compartido/ui/AvisosGlobales.module.css';
import { crearClienteConsultas } from './clienteConsultas';

/** Un QueryClient por pestaña y los avisos que aplican a cualquier pantalla. */
export function Proveedores({ children }: { children: ReactNode }) {
  const [cliente] = useState(() => crearClienteConsultas());
  return (
    <QueryClientProvider client={cliente}>
      {children}
      <div className={estilos.pila}>
        <AvisoSinConexion />
        <AvisoServidorLento />
      </div>
    </QueryClientProvider>
  );
}
