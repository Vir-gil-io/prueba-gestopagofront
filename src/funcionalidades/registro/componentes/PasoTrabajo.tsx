'use client';

import { useFormContext } from 'react-hook-form';
import { Campo } from '@/compartido/ui/Campo';
import type { ValoresRegistro } from '../esquemas/registro';
import estilos from './Registro.module.css';

/** Paso 4: información laboral. El ingreso se escribe como texto y se convierte a número al enviar. */
export function PasoTrabajo() {
  const { register, formState } = useFormContext<ValoresRegistro>();
  const errores = formState.errors.informacionLaboral;
  return (
    <>
      <div className={estilos.par}>
        <Campo id="ocupacion" etiqueta="Ocupación" error={errores?.ocupacion?.message}>
          <input autoComplete="organization-title" {...register('informacionLaboral.ocupacion')} />
        </Campo>
        <Campo
          id="empresa"
          etiqueta="Empresa"
          ayuda="Si trabajas por tu cuenta, escribe «Independiente»."
          error={errores?.empresa?.message}
        >
          <input autoComplete="organization" {...register('informacionLaboral.empresa')} />
        </Campo>
      </div>
      <Campo
        id="ingresoMensual"
        etiqueta="Ingreso mensual"
        ayuda="En pesos, antes de impuestos. Por ejemplo: 25000.50"
        error={errores?.ingresoMensual?.message}
      >
        <input inputMode="decimal" autoComplete="off" {...register('informacionLaboral.ingresoMensual')} />
      </Campo>
    </>
  );
}
