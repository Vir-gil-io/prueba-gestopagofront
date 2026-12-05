'use client';

import Image from 'next/image';
import { useState } from 'react';
import estilos from './LogoServicio.module.css';

function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  const texto = palabras.length >= 2 ? `${palabras[0]?.[0] ?? ''}${palabras[1]?.[0] ?? ''}` : (palabras[0] ?? '').slice(0, 2);
  return texto.toLocaleUpperCase('es-MX');
}

/** Logo del servicio (optimizado por Next, así la CSP solo permite imágenes propias). Si falla, un monograma. */
export function LogoServicio({ nombre, url, tamano }: { nombre: string; url: string; tamano: number }) {
  const [fallo, setFallo] = useState(false);
  const dimension = { width: tamano, height: tamano };
  if (fallo) {
    return (
      <span className={estilos.monograma} style={dimension} aria-hidden="true">
        {iniciales(nombre)}
      </span>
    );
  }
  return (
    <Image
      className={estilos.logo}
      src={url}
      alt=""
      width={tamano}
      height={tamano}
      onError={() => setFallo(true)}
    />
  );
}
