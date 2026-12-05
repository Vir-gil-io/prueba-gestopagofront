'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { Cuenta } from '@/compartido/contrato/cuentas';
import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { aCentavos, formatearMonto, sumarMontos } from '@/compartido/formato/montos';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';
import { claveVigente, descartarClave, marcarEnCurso } from '@/compartido/idempotencia';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Campo } from '@/compartido/ui/Campo';
import { Dialogo } from '@/compartido/ui/Dialogo';
import { abonar } from '../api/ejecutivo';
import { ABONO_MAXIMO, esquemaAbono, montoValido, type Abono, type EntradaAbono } from '../esquemas/abono';
import { CLAVES_TRAS_ABONO } from '../hooks/claves';
import estilos from './Ejecutivo.module.css';

interface Resultado {
  tono: 'exito' | 'error' | 'pendiente';
  texto: string;
  /** Cambia con cada resultado para que el aviso se vuelva a montar y reciba el foco. */
  numero: number;
}

const TEXTO_INCIERTO =
  'No supimos si el abono se aplicó. "Intentar de nuevo" usa la misma operación, así que no se abonará dos veces.';
const TEXTO_SIN_CONFIRMAR =
  'No supimos si el abono se aplicó. Revisa los movimientos de la cuenta antes de volver a abonar.';

/** Sin respuesta, un 5xx o una respuesta ilegible: el abono pudo aplicarse. Un 4xx dice con certeza que no. */
function resultadoIncierto(error: unknown): boolean {
  return !(error instanceof ErrorApi) || error.status === 0 || error.status >= 500 || error.tipo === 'RESPUESTA_INVALIDA';
}

/** Firma de la operación: los mismos datos reutilizan la clave de idempotencia; cualquier cambio genera otra. */
function firmaAbono(numeroCuenta: string, abono: Abono): string {
  return JSON.stringify([numeroCuenta, aCentavos(abono.monto), abono.concepto]);
}

/**
 * "Asignar saldo" a una cuenta ACTIVA. El botón abre una confirmación con el monto, la cuenta y el cliente; solo al
 * confirmar se envía, con una clave de idempotencia ligada a los datos. Si no se sabe si se aplicó, reintentar usa
 * la misma clave y Spring devuelve el abono original en lugar de sumar otra vez.
 */
export function FormularioAbono({ cuenta, nombreCliente }: { cuenta: Cuenta; nombreCliente: string }) {
  const id = useId();
  const espacio = `abono:${cuenta.numeroCuenta}`;
  const consultas = useQueryClient();
  const [porConfirmar, setPorConfirmar] = useState<Abono | null>(null);
  const [incierto, setIncierto] = useState(false);
  const [resultado, setResultadoActual] = useState<Resultado | null>(null);
  const {
    register,
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<EntradaAbono, unknown, Abono>({
    resolver: zodResolver(esquemaAbono),
    defaultValues: { monto: '', concepto: '' },
    mode: 'onTouched',
    reValidateMode: 'onChange',
  });

  const anunciar = (tono: Resultado['tono'], texto: string) =>
    setResultadoActual((anterior) => ({ tono, texto, numero: (anterior?.numero ?? 0) + 1 }));

  const refrescar = () => {
    for (const clave of CLAVES_TRAS_ABONO) {
      void consultas.invalidateQueries({ queryKey: clave });
    }
  };

  const mutacion = useMutation({
    mutationFn: (abono: Abono) => {
      const { clave } = claveVigente(espacio, firmaAbono(cuenta.numeroCuenta, abono));
      marcarEnCurso(espacio);
      return abonar({
        claveIdempotencia: clave,
        numeroCuenta: cuenta.numeroCuenta,
        monto: abono.monto,
        concepto: abono.concepto,
      });
    },
    onSuccess: (movimiento, abono) => {
      descartarClave(espacio);
      setPorConfirmar(null);
      setIncierto(false);
      reset();
      anunciar(
        'exito',
        `Abonamos ${formatearMonto(abono.monto)}. Saldo nuevo: ${formatearMonto(movimiento.saldoResultante)}.`,
      );
      refrescar();
    },
    onError: (error) => {
      if (sesionTerminada(error)) {
        return;
      }
      if (resultadoIncierto(error)) {
        setIncierto(true);
        return;
      }
      // Spring lo rechazó: no se aplicó, así que la clave ya no sirve.
      descartarClave(espacio);
      setPorConfirmar(null);
      setIncierto(false);
      anunciar('error', error.message);
    },
  });

  const cerrarConfirmacion = () => {
    if (mutacion.isPending) {
      return;
    }
    if (incierto) {
      anunciar('pendiente', TEXTO_SIN_CONFIRMAR);
      refrescar();
    }
    setPorConfirmar(null);
    setIncierto(false);
  };

  const montoEscrito = useWatch({ control, name: 'monto' });
  const monto = montoValido(montoEscrito ?? '');
  const saldoResultante = monto === null ? null : sumarMontos(cuenta.saldo, monto);
  const textoBoton = monto === null ? 'Abonar' : `Abonar ${formatearMonto(monto)}`;

  return (
    <div className={estilos.bloqueAbono}>
      <h4 className={estilos.tituloAbono}>Asignar saldo</h4>
      <form
        className={estilos.formularioAbono}
        noValidate
        onSubmit={handleSubmit((abono) => {
          setResultadoActual(null);
          setIncierto(false);
          setPorConfirmar(abono);
        })}
      >
        <div className={estilos.camposAbono}>
          <Campo
            id={`${id}-monto`}
            etiqueta="Monto"
            ayuda={`Hasta ${formatearMonto(ABONO_MAXIMO)} por abono.`}
            error={errors.monto?.message}
          >
            <input type="text" inputMode="decimal" autoComplete="off" {...register('monto')} />
          </Campo>
          <Campo
            id={`${id}-concepto`}
            etiqueta="Concepto"
            ayuda="Lo verá el cliente en sus movimientos."
            error={errors.concepto?.message}
          >
            <input type="text" autoComplete="off" maxLength={120} {...register('concepto')} />
          </Campo>
        </div>
        <div className={estilos.vistaPrevia} role="group" aria-label="Vista previa del abono">
          <dl>
            <div>
              <dt>Saldo actual</dt>
              <dd>{formatearMonto(cuenta.saldo)}</dd>
            </div>
            <div>
              <dt>Abono</dt>
              <dd>{monto === null ? '—' : `+${formatearMonto(monto)}`}</dd>
            </div>
            <div className={estilos.resultante}>
              <dt>Saldo resultante</dt>
              <dd>{saldoResultante === null ? '—' : formatearMonto(saldoResultante)}</dd>
            </div>
          </dl>
          <Boton type="submit" ancho>
            {textoBoton}
          </Boton>
        </div>
      </form>
      {resultado && (
        <Aviso key={resultado.numero} tono={resultado.tono} enfocar>
          {resultado.texto}
        </Aviso>
      )}
      {porConfirmar && (
        <Dialogo
          abierto
          titulo={`¿Abonar ${formatearMonto(porConfirmar.monto)} a la cuenta ${enmascararFinal(cuenta.numeroCuenta)} de ${nombreCliente}?`}
          descripcion={
            <>
              <p>
                El saldo pasará de {formatearMonto(cuenta.saldo)} a{' '}
                {formatearMonto(sumarMontos(cuenta.saldo, porConfirmar.monto))}.
              </p>
              <p>Concepto: {porConfirmar.concepto}</p>
            </>
          }
          onCerrar={cerrarConfirmacion}
          acciones={
            <>
              <Boton cargando={mutacion.isPending} onClick={() => mutacion.mutate(porConfirmar)}>
                {incierto ? 'Intentar de nuevo' : `Abonar ${formatearMonto(porConfirmar.monto)}`}
              </Boton>
              <Boton variante="secundario" onClick={cerrarConfirmacion} disabled={mutacion.isPending}>
                Cancelar
              </Boton>
            </>
          }
        >
          {incierto && (
            <Aviso tono="error" enfocar>
              {TEXTO_INCIERTO}
            </Aviso>
          )}
        </Dialogo>
      )}
    </div>
  );
}
