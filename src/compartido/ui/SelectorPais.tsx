'use client';

import { useEffect, useId, useMemo, useState, type KeyboardEvent, type Ref } from 'react';
import type { Pais } from '@/compartido/contrato/clientes';
import { sinAcentos } from '@/compartido/formato/texto';
import estilos from './SelectorPais.module.css';

export interface SelectorPaisProps {
  id?: string;
  name?: string;
  paises: readonly Pais[];
  /** Nombre del país elegido. */
  valor: string;
  onCambiar: (nombre: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  ref?: Ref<HTMLInputElement>;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

/** Primero los países que empiezan con lo escrito y después los que lo contienen, sin importar acentos. */
function filtrar(paises: readonly { pais: Pais; clave: string }[], consulta: string): Pais[] {
  const buscado = sinAcentos(consulta);
  if (!buscado) {
    return paises.map(({ pais }) => pais);
  }
  const alInicio = paises.filter(({ clave }) => clave.startsWith(buscado));
  const dentro = paises.filter(({ clave }) => !clave.startsWith(buscado) && clave.includes(buscado));
  return [...alInicio, ...dentro].map(({ pais }) => pais);
}

/**
 * Combobox ARIA con lista filtrada (patrón "list autocomplete" de la APG). Escribir filtra; flechas y Enter
 * eligen; Escape o salir sin elegir regresan al país que ya estaba.
 */
export function SelectorPais({
  id: idRecibido,
  name,
  paises,
  valor,
  onCambiar,
  onBlur,
  disabled,
  ref,
  'aria-describedby': describe,
  'aria-invalid': invalido,
}: SelectorPaisProps) {
  const idPropio = useId();
  const id = idRecibido ?? idPropio;
  const idLista = `${id}-lista`;
  const [texto, setTexto] = useState<string | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);

  const conClave = useMemo(() => paises.map((pais) => ({ pais, clave: sinAcentos(pais.nombre) })), [paises]);
  const opciones = useMemo(() => filtrar(conClave, texto ?? ''), [conClave, texto]);
  const idOpcion = (pais: Pais) => `${id}-opcion-${pais.codigo}`;
  const opcionActiva = abierto ? opciones[activo] : undefined;
  const conLista = abierto && opciones.length > 0;

  useEffect(() => {
    if (opcionActiva) {
      document.getElementById(`${id}-opcion-${opcionActiva.codigo}`)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [id, opcionActiva]);

  function cerrar() {
    setTexto(null);
    setAbierto(false);
    setActivo(-1);
  }

  function elegir(pais: Pais) {
    onCambiar(pais.nombre);
    cerrar();
  }

  function exacto(consulta: string): Pais | undefined {
    const buscado = sinAcentos(consulta);
    return conClave.find(({ clave }) => clave === buscado)?.pais;
  }

  function alTeclear(evento: KeyboardEvent<HTMLInputElement>) {
    switch (evento.key) {
      case 'ArrowDown': {
        evento.preventDefault();
        if (!abierto) {
          setAbierto(true);
          setActivo(Math.max(0, opciones.findIndex((pais) => pais.nombre === valor)));
        } else {
          setActivo((indice) => Math.min(indice + 1, opciones.length - 1));
        }
        break;
      }
      case 'ArrowUp': {
        evento.preventDefault();
        setActivo((indice) => Math.max(indice - 1, 0));
        break;
      }
      case 'Enter': {
        if (!abierto) {
          return;
        }
        evento.preventDefault();
        const elegido = opciones[activo] ?? exacto(texto ?? '') ?? (opciones.length === 1 ? opciones[0] : undefined);
        if (elegido) {
          elegir(elegido);
        }
        break;
      }
      case 'Escape': {
        if (abierto || texto !== null) {
          evento.preventDefault();
          cerrar();
        }
        break;
      }
      default:
    }
  }

  function alSalir() {
    const elegido = texto === null ? undefined : exacto(texto);
    if (elegido && elegido.nombre !== valor) {
      onCambiar(elegido.nombre);
    }
    cerrar();
    onBlur?.();
  }

  return (
    <div className={estilos.selector}>
      <input
        ref={ref}
        id={id}
        name={name}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={conLista}
        aria-controls={idLista}
        aria-activedescendant={opcionActiva ? idOpcion(opcionActiva) : undefined}
        aria-describedby={describe}
        aria-invalid={invalido}
        autoComplete="off"
        spellCheck={false}
        disabled={disabled}
        value={texto ?? valor}
        onChange={(evento) => {
          setTexto(evento.target.value);
          setAbierto(true);
          setActivo(-1);
        }}
        onClick={() => setAbierto(true)}
        onKeyDown={alTeclear}
        onBlur={alSalir}
      />
      <svg className={estilos.flecha} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <ul id={idLista} role="listbox" aria-label="Países" className={estilos.lista} hidden={!conLista}>
        {conLista &&
          opciones.map((pais, indice) => (
            <li
              key={pais.codigo}
              id={idOpcion(pais)}
              role="option"
              aria-selected={indice === activo}
              className={estilos.opcion}
              onMouseDown={(evento) => evento.preventDefault()}
              onMouseEnter={() => setActivo(indice)}
              onClick={() => elegir(pais)}
            >
              {pais.nombre}
            </li>
          ))}
      </ul>
      {abierto && opciones.length === 0 && (
        <p className={estilos.vacio} role="status">
          Ningún país coincide con «{texto}».
        </p>
      )}
    </div>
  );
}
