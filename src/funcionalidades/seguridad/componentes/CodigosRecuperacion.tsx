'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { useCopiar } from '../hooks/useCopiar';
import estilos from './Seguridad.module.css';

const NOMBRE_ARCHIVO = 'codigos-recuperacion-ventanilla.txt';

function textoDelArchivo(codigos: string[]): string {
  return [
    'Ventanilla: códigos de recuperación',
    'Cada código sirve una sola vez para entrar si no tienes tu app autenticadora ni tu correo.',
    '',
    ...codigos,
    '',
  ].join('\n');
}

/** Descarga en el navegador: el archivo se arma aquí y nunca pasa por el servidor. */
function descargar(codigos: string[]) {
  const url = URL.createObjectURL(new Blob([textoDelArchivo(codigos)], { type: 'text/plain;charset=utf-8' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = NOMBRE_ARCHIVO;
  enlace.click();
  URL.revokeObjectURL(url);
}

/**
 * Los 10 códigos de recuperación, que el servidor no vuelve a mostrar. "Listo" se habilita hasta que la persona
 * confirma que los guardó.
 */
export function CodigosRecuperacion({ codigos, onListo }: { codigos: string[]; onListo: () => void }) {
  const idTitulo = useId();
  const idLista = useId();
  const titulo = useRef<HTMLHeadingElement>(null);
  const [guardados, setGuardados] = useState(false);
  const { copiar, copiado, fallo } = useCopiar();

  // Aparecen en lugar del botón o del diálogo que los pidió: el foco pasa al título para no perderse.
  useEffect(() => {
    titulo.current?.focus();
  }, []);

  return (
    <div className={estilos.codigos} role="group" aria-labelledby={idTitulo}>
      <h3 ref={titulo} id={idTitulo} className={estilos.tituloCodigos} tabIndex={-1}>
        Guarda tus códigos de recuperación
      </h3>
      <p className={estilos.descripcion}>
        Cada código sirve una sola vez para entrar si pierdes tu teléfono. Es la única vez que los verás: guárdalos
        fuera de este dispositivo.
      </p>
      <p id={idLista} className="solo-lectores">
        Códigos de recuperación
      </p>
      <ul className={estilos.listaCodigos} aria-labelledby={idLista}>
        {codigos.map((codigo) => (
          <li key={codigo}>{codigo}</li>
        ))}
      </ul>
      <div className={estilos.acciones}>
        <Boton variante="secundario" onClick={() => void copiar(codigos.join('\n'))}>
          Copiar códigos
        </Boton>
        <Boton variante="secundario" onClick={() => descargar(codigos)}>
          Descargar
        </Boton>
      </div>
      <p className={estilos.confirmacionCopia} role="status">
        {copiado ? 'Copiamos los códigos.' : ''}
      </p>
      {fallo && <Aviso tono="error">No pudimos copiar. Selecciona los códigos y cópialos a mano.</Aviso>}
      <label className={estilos.casilla}>
        <input type="checkbox" checked={guardados} onChange={(evento) => setGuardados(evento.target.checked)} />
        Guardé mis códigos en un lugar seguro
      </label>
      <div className={estilos.acciones}>
        <Boton disabled={!guardados} onClick={onListo}>
          Listo
        </Boton>
      </div>
    </div>
  );
}
