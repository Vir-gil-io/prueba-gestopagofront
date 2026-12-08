'use client';

import { Controller, useFormContext, useWatch, type Path } from 'react-hook-form';
import { esquemaEstadoCivil, esquemaSexo } from '@/compartido/contrato/clientes';
import { Campo, MensajeError } from '@/compartido/ui/Campo';
import { SelectorPais } from '@/compartido/ui/SelectorPais';
import { coincidenciasCurp, validarCurp } from '@/compartido/validacion/curp';
import { haceAnios, hoyEnMexico } from '@/compartido/validacion/reglas';
import { coincideRfcConFecha, fechaDeRfc } from '@/compartido/validacion/rfc';
import { ETIQUETAS_ESTADO_CIVIL, ETIQUETAS_SEXO, MENSAJES, type ValoresRegistro } from '../esquemas/registro';
import { usePaises } from '../hooks/useCatalogosRegistro';
import { AyudaCatalogo } from './AyudaCatalogo';
import { Pistas, type Pista } from './Pistas';
import estilos from './Registro.module.css';

/** Pone en mayúsculas lo escrito sin mover el cursor. */
export function aMayusculas(control: HTMLInputElement) {
  const mayusculas = control.value.toUpperCase();
  if (mayusculas === control.value) {
    return;
  }
  const { selectionStart, selectionEnd } = control;
  control.value = mayusculas;
  if (selectionStart !== null && selectionEnd !== null) {
    control.setSelectionRange(selectionStart, selectionEnd);
  }
}

/**
 * La coherencia de CURP y RFC depende de la fecha y el sexo. React Hook Form solo revalida el campo que cambió, así
 * que al cambiar uno de esos se vuelven a revisar los documentos que ya tenían error o que ya se habían llenado.
 */
function useRevisarDocumentos() {
  const { getFieldState, trigger } = useFormContext<ValoresRegistro>();
  return (nombres: Path<ValoresRegistro>[]) => {
    const pendientes = nombres.filter((nombre) => {
      const estado = getFieldState(nombre);
      return Boolean(estado.error) || estado.isTouched;
    });
    if (pendientes.length > 0) {
      void trigger(pendientes);
    }
  };
}

function pistasCurp(curp: string, fecha: string, sexo: string): Pista[] {
  const valor = curp.toUpperCase();
  if (valor.length !== 18) {
    return [];
  }
  const { formato, digito } = validarCurp(valor);
  if (!formato) {
    return [{ tono: 'alerta', texto: MENSAJES.curpFormato }];
  }
  if (!digito) {
    return [{ tono: 'alerta', texto: MENSAJES.curpDigito }];
  }
  const sexoElegido = esquemaSexo.safeParse(sexo);
  const coincide = coincidenciasCurp(valor, fecha, sexoElegido.success ? sexoElegido.data : '');
  const pistas: Pista[] = [];
  if (coincide.fecha !== null) {
    pistas.push(coincide.fecha ? { tono: 'ok', texto: MENSAJES.curpCoincide } : { tono: 'alerta', texto: MENSAJES.fechaCurp(valor) });
  }
  if (coincide.sexo === false) {
    pistas.push({ tono: 'alerta', texto: MENSAJES.sexoCurp(valor) });
  }
  return pistas;
}

function pistasRfc(rfc: string, fecha: string): Pista[] {
  const valor = rfc.toUpperCase();
  if (fechaDeRfc(valor) === null) {
    return valor.length === 13 ? [{ tono: 'alerta', texto: MENSAJES.rfcFormato }] : [];
  }
  const coincide = coincideRfcConFecha(valor, fecha);
  if (coincide === null) {
    return [];
  }
  return [coincide ? { tono: 'ok', texto: MENSAJES.rfcCoincide } : { tono: 'alerta', texto: MENSAJES.fechaRfc(valor) }];
}

function CampoCurp() {
  const { register, control, formState } = useFormContext<ValoresRegistro>();
  const [curp, fecha, sexo] = useWatch({
    control,
    name: ['datosPersonales.curp', 'datosPersonales.fechaNacimiento', 'datosPersonales.sexo'],
  });
  const error = formState.errors.datosPersonales?.curp?.message;
  const campo = register('datosPersonales.curp');
  return (
    <div className={estilos.documento}>
      <Campo id="curp" etiqueta="CURP" ayuda="Está en tu acta de nacimiento y en tu INE." error={error}>
        <input
          {...campo}
          onChange={(evento) => {
            aMayusculas(evento.target);
            return campo.onChange(evento);
          }}
          maxLength={18}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
      </Campo>
      <Pistas lineas={error ? [] : pistasCurp(curp, fecha, sexo)} contador={`${curp.length}/18`} />
    </div>
  );
}

function CampoRfc() {
  const { register, control, formState } = useFormContext<ValoresRegistro>();
  const [rfc, fecha] = useWatch({ control, name: ['datosPersonales.rfc', 'datosPersonales.fechaNacimiento'] });
  const error = formState.errors.datosPersonales?.rfc?.message;
  const campo = register('datosPersonales.rfc');
  return (
    <div className={estilos.documento}>
      <Campo id="rfc" etiqueta="RFC" ayuda="13 caracteres con homoclave, como en tu constancia de situación fiscal." error={error}>
        <input
          {...campo}
          onChange={(evento) => {
            aMayusculas(evento.target);
            return campo.onChange(evento);
          }}
          maxLength={13}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
      </Campo>
      <Pistas lineas={error ? [] : pistasRfc(rfc, fecha)} contador={`${rfc.length}/13`} />
    </div>
  );
}

function GrupoSexo() {
  const { register, formState } = useFormContext<ValoresRegistro>();
  const revisarDocumentos = useRevisarDocumentos();
  const error = formState.errors.datosPersonales?.sexo?.message;
  const campo = register('datosPersonales.sexo');
  return (
    <fieldset
      className={`${estilos.grupo} ${error ? estilos.grupoConError : ''}`}
      aria-describedby={error ? 'sexo-ayuda sexo-error' : 'sexo-ayuda'}
    >
      <legend className={estilos.leyenda}>Sexo</legend>
      <div className={estilos.opciones}>
        {esquemaSexo.options.map((sexo) => (
          <label key={sexo} className={estilos.opcion}>
            <input
              type="radio"
              value={sexo}
              {...campo}
              onChange={(evento) => campo.onChange(evento).then(() => revisarDocumentos(['datosPersonales.curp']))}
            />
            {ETIQUETAS_SEXO[sexo]}
          </label>
        ))}
      </div>
      {/* La ayuda va debajo para que las opciones queden a la altura del campo de fecha. */}
      <p id="sexo-ayuda" className={estilos.ayuda}>
        Como aparece en tu CURP.
      </p>
      {error && <MensajeError id="sexo-error">{error}</MensajeError>}
    </fieldset>
  );
}

/** Paso 1: datos personales, con la CURP y el RFC comparados en vivo contra la fecha y el sexo. */
export function PasoIdentidad() {
  const { register, control, formState } = useFormContext<ValoresRegistro>();
  const paises = usePaises();
  const revisarDocumentos = useRevisarDocumentos();
  const errores = formState.errors.datosPersonales;
  const hoy = hoyEnMexico();
  const fecha = register('datosPersonales.fechaNacimiento');

  return (
    <>
      <div className={estilos.par}>
        <Campo id="nombre" etiqueta="Nombre" error={errores?.nombre?.message}>
          <input autoComplete="given-name" {...register('datosPersonales.nombre')} />
        </Campo>
        <Campo id="segundoNombre" etiqueta="Segundo nombre (opcional)" error={errores?.segundoNombre?.message}>
          <input autoComplete="additional-name" {...register('datosPersonales.segundoNombre')} />
        </Campo>
      </div>
      <div className={estilos.par}>
        <Campo id="apellidoPaterno" etiqueta="Apellido paterno" error={errores?.apellidoPaterno?.message}>
          <input autoComplete="family-name" {...register('datosPersonales.apellidoPaterno')} />
        </Campo>
        <Campo id="apellidoMaterno" etiqueta="Apellido materno" error={errores?.apellidoMaterno?.message}>
          <input autoComplete="off" {...register('datosPersonales.apellidoMaterno')} />
        </Campo>
      </div>
      <div className={estilos.par}>
        <Campo id="fechaNacimiento" etiqueta="Fecha de nacimiento" error={errores?.fechaNacimiento?.message}>
          <input
            type="date"
            min={haceAnios(120, hoy)}
            max={haceAnios(18, hoy)}
            autoComplete="bday"
            {...fecha}
            onChange={(evento) =>
              fecha.onChange(evento).then(() => revisarDocumentos(['datosPersonales.curp', 'datosPersonales.rfc']))
            }
          />
        </Campo>
        <GrupoSexo />
      </div>
      <CampoCurp />
      <CampoRfc />
      <div className={estilos.par}>
        <Controller
          control={control}
          name="datosPersonales.nacionalidad"
          render={({ field, fieldState }) => (
            <Campo
              id="nacionalidad"
              etiqueta="Nacionalidad"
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
        <Campo id="estadoCivil" etiqueta="Estado civil" error={errores?.estadoCivil?.message}>
          <select {...register('datosPersonales.estadoCivil')}>
            <option value="">Elige una opción</option>
            {esquemaEstadoCivil.options.map((estado) => (
              <option key={estado} value={estado}>
                {ETIQUETAS_ESTADO_CIVIL[estado]}
              </option>
            ))}
          </select>
        </Campo>
      </div>
    </>
  );
}
