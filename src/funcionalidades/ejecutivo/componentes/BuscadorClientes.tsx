'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { Paginador } from '@/compartido/ui/Paginador';
import { useBusquedaClientes } from '../busquedaClientes';
import { CRITERIOS, esquemaBusqueda, type Criterio, type CriteriosClientes, type ValoresBusqueda } from '../esquemas/busqueda';
import { useClientes } from '../hooks/useClientes';
import { TablaClientes } from './TablaClientes';
import estilos from './Ejecutivo.module.css';

const AYUDAS: Record<Criterio, string> = {
  nombre: 'Nombre de pila y apellidos, por ejemplo: Juan Pérez López.',
  curp: '18 letras y números.',
  rfc: '12 o 13 letras y números.',
  numeroCuenta: '10 dígitos.',
  correo: 'El correo con el que se registró.',
};

const MODO_TECLADO: Record<Criterio, 'text' | 'numeric' | 'email'> = {
  nombre: 'text',
  curp: 'text',
  rfc: 'text',
  numeroCuenta: 'numeric',
  correo: 'email',
};

/**
 * /ejecutivo/clientes: busca por un criterio a la vez y pide al enviar el formulario, no en cada tecla. Vacío lista
 * a todos. Repetir la misma búsqueda la vuelve a pedir: el ejecutivo espera ver datos al día.
 */
export function BuscadorClientes() {
  const idTexto = useId();
  const tabla = useRef<HTMLTableElement>(null);
  const { valores, criterios, pagina, buscar, irAPagina } = useBusquedaClientes();
  const consulta = useClientes(criterios, pagina);
  const {
    register,
    handleSubmit,
    control,
    getValues,
    formState: { errors },
  } = useForm<ValoresBusqueda, unknown, CriteriosClientes>({
    resolver: zodResolver(esquemaBusqueda),
    defaultValues: valores,
    reValidateMode: 'onChange',
  });
  const criterio = useWatch({ control, name: 'criterio' });
  const etiqueta = CRITERIOS.find((opcion) => opcion.valor === criterio)?.etiqueta ?? 'Texto';

  const enviar = handleSubmit((nuevos) => {
    if (JSON.stringify(nuevos) === JSON.stringify(criterios) && pagina === 0) {
      void consulta.refetch();
      return;
    }
    buscar(getValues(), nuevos);
  });

  const cambiarPagina = (numero: number) => {
    irAPagina(numero);
    tabla.current?.focus();
  };

  const conCriterios = Object.keys(criterios).length > 0;
  let resultados;
  if (consulta.isPending) {
    resultados = <Esqueleto lineas={6} />;
  } else if (consulta.isError) {
    const mensaje =
      consulta.error instanceof ErrorApi ? consulta.error.message : 'No pudimos cargar los clientes. Inténtalo de nuevo.';
    resultados = <EstadoError mensaje={mensaje} onReintentar={() => void consulta.refetch()} />;
  } else if (consulta.data.contenido.length === 0) {
    resultados = (
      <EstadoVacio
        titulo="No encontramos clientes."
        descripcion={conCriterios ? 'Revisa el dato o busca por otro criterio.' : 'Aún no hay clientes registrados.'}
      />
    );
  } else {
    const { contenido, totalElementos, totalPaginas } = consulta.data;
    resultados = (
      <>
        <p className={estilos.resumen} role="status">
          {totalElementos === 1 ? '1 cliente' : `${totalElementos} clientes`}
          {conCriterios ? ' con ese criterio' : ''}
        </p>
        <TablaClientes clientes={contenido} ocupada={consulta.isPlaceholderData} referencia={tabla} />
        <Paginador pagina={pagina} totalPaginas={totalPaginas} onCambiar={cambiarPagina} />
      </>
    );
  }

  return (
    <div className={estilos.hoja}>
      <h1 className={estilos.titulo}>Clientes</h1>
      <p className={estilos.bajada}>Busca por un dato del cliente. Deja el campo vacío para ver a todos.</p>
      <form className={estilos.busqueda} role="search" aria-label="Buscar clientes" noValidate onSubmit={enviar}>
        <Campo id={`${idTexto}-criterio`} etiqueta="Buscar por">
          <select {...register('criterio')}>
            {CRITERIOS.map((opcion) => (
              <option key={opcion.valor} value={opcion.valor}>
                {opcion.etiqueta}
              </option>
            ))}
          </select>
        </Campo>
        <Campo id={idTexto} etiqueta={etiqueta} ayuda={AYUDAS[criterio]} error={errors.texto?.message}>
          <input
            type="text"
            inputMode={MODO_TECLADO[criterio]}
            autoComplete="off"
            spellCheck={false}
            maxLength={100}
            {...register('texto')}
          />
        </Campo>
        <Boton type="submit" cargando={consulta.isFetching && !consulta.isPending}>
          Buscar
        </Boton>
      </form>
      {resultados}
    </div>
  );
}
