'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Controller, useFormContext, useWatch, type Path } from 'react-hook-form';
import type { CodigoPostal } from '@/compartido/contrato/clientes';
import { sinAcentos } from '@/compartido/formato/texto';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Campo } from '@/compartido/ui/Campo';
import { SelectorPais } from '@/compartido/ui/SelectorPais';
import { CINCO_DIGITOS } from '@/compartido/validacion/reglas';
import type { ValoresRegistro } from '../esquemas/registro';
import {
  consultaCodigoPostal,
  consultaEstados,
  useCodigoPostal,
  useEstados,
  usePaises,
} from '../hooks/useCatalogosRegistro';
import { AyudaCatalogo } from './AyudaCatalogo';
import estilos from './Registro.module.css';

const OTRA = '__otra__';

export const MENSAJE_CP_NO_ENCONTRADO = 'No encontramos este código postal. Revísalo o captura los datos a mano.';
export const MENSAJE_CP_NO_DISPONIBLE = 'El catálogo de códigos postales no está disponible; captura los datos a mano.';

function coloniasDe(datos: CodigoPostal | undefined): string[] {
  if (!datos) {
    return [];
  }
  return [...new Set(datos.asentamientos.map((asentamiento) => asentamiento.nombre))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );
}

/** Paso 3: el código postal llena estado, municipio y la lista de colonias; si no se encuentra, se captura a mano. */
export function PasoDomicilio() {
  const { register, control, setValue, getValues, getFieldState, formState } = useFormContext<ValoresRegistro>();
  const clienteConsultas = useQueryClient();
  const [pais, codigoPostal, estado] = useWatch({
    control,
    name: ['domicilio.pais', 'domicilio.codigoPostal', 'domicilio.estado'],
  });
  const enMexico = sinAcentos(pais) === 'mexico';
  const paises = usePaises();
  const estados = useEstados();
  const consultaCp = useCodigoPostal(codigoPostal, enMexico);
  const datosCp = enMexico && CINCO_DIGITOS.test(codigoPostal) ? consultaCp.data : undefined;
  const colonias = useMemo(() => coloniasDe(datosCp), [datosCp]);
  // "Otra" se recuerda por código postal: al cambiar de código vuelve a mostrarse la lista.
  const [otraEnCp, setOtraEnCp] = useState<string | null>(null);
  const errores = formState.errors.domicilio;

  const nombresEstados = useMemo(
    () => (estados.data ?? []).map((entidad) => entidad.nombre).sort((a, b) => a.localeCompare(b, 'es')),
    [estados.data],
  );

  function poner(nombre: Path<ValoresRegistro>, valor: string) {
    setValue(nombre, valor, { shouldDirty: true, shouldValidate: Boolean(getFieldState(nombre).error) });
  }

  /** Al completar los 5 dígitos: consulta (o toma del caché) y llena lo que sabe SEPOMEX. */
  async function completarCodigoPostal(cp: string) {
    let datos: CodigoPostal;
    try {
      datos = await clienteConsultas.fetchQuery(consultaCodigoPostal(cp));
    } catch {
      return; // El mensaje lo muestra la consulta de abajo.
    }
    if (getValues('domicilio.codigoPostal') !== cp) {
      return;
    }
    const catalogo = clienteConsultas.getQueryData(consultaEstados.queryKey) ?? [];
    const entidad = catalogo.find((candidata) => sinAcentos(candidata.nombre) === sinAcentos(datos.estado));
    poner('domicilio.estado', entidad?.nombre ?? datos.estado);
    poner('domicilio.municipio', datos.municipio);
    const nuevas = coloniasDe(datos);
    const actual = getValues('domicilio.colonia');
    poner('domicilio.colonia', nuevas.includes(actual) ? actual : nuevas.length === 1 ? (nuevas[0] ?? '') : '');
  }

  const campoCp = register('domicilio.codigoPostal');

  let estadoCp: { texto: string; aviso: boolean } | null = null;
  if (enMexico && CINCO_DIGITOS.test(codigoPostal)) {
    if (consultaCp.isFetching) {
      estadoCp = { texto: 'Buscando el código postal…', aviso: false };
    } else if (consultaCp.isError) {
      const noExiste = consultaCp.error instanceof ErrorApi && consultaCp.error.status === 404;
      estadoCp = { texto: noExiste ? MENSAJE_CP_NO_ENCONTRADO : MENSAJE_CP_NO_DISPONIBLE, aviso: true };
    } else if (datosCp) {
      const total = colonias.length;
      estadoCp = {
        texto: `${datosCp.municipio}, ${datosCp.estado}: ${total} ${total === 1 ? 'colonia' : 'colonias'}.`,
        aviso: false,
      };
    }
  }

  return (
    <>
      <div className={estilos.par}>
        <Controller
          control={control}
          name="domicilio.pais"
          render={({ field, fieldState }) => (
            <Campo
              id="pais"
              etiqueta="País"
              error={fieldState.error?.message}
              ayuda={
                paises.isError ? (
                  <AyudaCatalogo texto="No pudimos cargar la lista de países." onReintentar={() => void paises.refetch()} />
                ) : undefined
              }
            >
              <SelectorPais
                ref={field.ref}
                name={field.name}
                paises={paises.data ?? []}
                valor={field.value}
                onCambiar={field.onChange}
                onBlur={field.onBlur}
              />
            </Campo>
          )}
        />
        <Campo id="codigoPostal" etiqueta="Código postal" error={errores?.codigoPostal?.message}>
          <input
            {...campoCp}
            inputMode="numeric"
            maxLength={5}
            autoComplete="postal-code"
            onChange={(evento) => {
              evento.target.value = evento.target.value.replace(/\D/g, '').slice(0, 5);
              const cp = evento.target.value;
              if (enMexico && CINCO_DIGITOS.test(cp)) {
                void completarCodigoPostal(cp);
              }
              return campoCp.onChange(evento);
            }}
          />
        </Campo>
      </div>

      <p className={`${estilos.estadoCp} ${estadoCp?.aviso ? estilos.estadoCpAviso : ''}`} aria-live="polite">
        {estadoCp?.texto}
      </p>

      <div className={estilos.par}>
        {enMexico && nombresEstados.length > 0 ? (
          <Campo id="estado" etiqueta="Estado" error={errores?.estado?.message}>
            <select autoComplete="address-level1" {...register('domicilio.estado')}>
              <option value="">Elige tu estado</option>
              {estado && !nombresEstados.includes(estado) && <option value={estado}>{estado}</option>}
              {nombresEstados.map((nombre) => (
                <option key={nombre} value={nombre}>
                  {nombre}
                </option>
              ))}
            </select>
          </Campo>
        ) : (
          <Campo
            id="estado"
            etiqueta={enMexico ? 'Estado' : 'Estado o provincia'}
            error={errores?.estado?.message}
            ayuda={
              enMexico && estados.isError ? (
                <AyudaCatalogo texto="No pudimos cargar la lista de estados." onReintentar={() => void estados.refetch()} />
              ) : undefined
            }
          >
            <input autoComplete="address-level1" {...register('domicilio.estado')} />
          </Campo>
        )}
        <Campo id="municipio" etiqueta="Municipio o alcaldía" error={errores?.municipio?.message}>
          <input autoComplete="address-level2" {...register('domicilio.municipio')} />
        </Campo>
      </div>

      <Controller
        control={control}
        name="domicilio.colonia"
        render={({ field, fieldState }) => {
          const otra = otraEnCp === codigoPostal || (field.value !== '' && !colonias.includes(field.value));
          const campoTexto = (id: string, etiqueta: string) => (
            <Campo id={id} etiqueta={etiqueta} error={fieldState.error?.message}>
              <input
                ref={field.ref}
                name={field.name}
                autoComplete="address-level3"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            </Campo>
          );
          if (colonias.length === 0) {
            return campoTexto('colonia', 'Colonia');
          }
          return (
            <>
              <Campo id="colonia" etiqueta="Colonia" error={otra ? undefined : fieldState.error?.message}>
                <select
                  ref={otra ? undefined : field.ref}
                  value={otra ? OTRA : field.value}
                  onBlur={otra ? undefined : field.onBlur}
                  onChange={(evento) => {
                    if (evento.target.value === OTRA) {
                      setOtraEnCp(codigoPostal);
                      field.onChange('');
                    } else {
                      setOtraEnCp(null);
                      field.onChange(evento.target.value);
                    }
                  }}
                >
                  <option value="">Elige tu colonia</option>
                  {colonias.map((nombre) => (
                    <option key={nombre} value={nombre}>
                      {nombre}
                    </option>
                  ))}
                  <option value={OTRA}>Otra</option>
                </select>
              </Campo>
              {otra && campoTexto('coloniaOtra', 'Escribe tu colonia')}
            </>
          );
        }}
      />

      <Campo id="calle" etiqueta="Calle" error={errores?.calle?.message}>
        <input autoComplete="address-line1" {...register('domicilio.calle')} />
      </Campo>
      <div className={estilos.par}>
        <Campo id="numeroExterior" etiqueta="Número exterior" error={errores?.numeroExterior?.message}>
          <input autoComplete="off" {...register('domicilio.numeroExterior')} />
        </Campo>
        <Campo id="numeroInterior" etiqueta="Número interior (opcional)" error={errores?.numeroInterior?.message}>
          <input autoComplete="address-line2" {...register('domicilio.numeroInterior')} />
        </Campo>
      </div>
    </>
  );
}
