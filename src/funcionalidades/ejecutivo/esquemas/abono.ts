import { z } from 'zod';
import { formatearMonto } from '@/compartido/formato/montos';
import { TEXTO_LIBRE } from '@/compartido/validacion/reglas';

/** Replica ABONOS_MONTO_MAXIMO de Spring: arriba de esto el servidor responde 422 MONTO_INVALIDO. */
export const ABONO_MAXIMO = 50_000;

const MONTO = /^\d{1,10}(\.\d{1,2})?$/;
const LARGO_CONCEPTO = 'El concepto debe tener de 3 a 120 caracteres.';

/** "$1,500.5" → "1500.5": se aceptan el signo de pesos, las comas y los espacios que se pegan de otro lado. */
function limpiarMonto(texto: string): string {
  return texto.replace(/[$,\s]/g, '');
}

export const esquemaMontoAbono = z
  .string()
  .transform(limpiarMonto)
  .pipe(
    z
      .string()
      .min(1, 'Escribe el monto.')
      .regex(MONTO, 'Escribe un monto válido, con hasta 2 decimales.')
      .refine((valor) => Number(valor) > 0, 'El monto debe ser mayor a cero.')
      .refine((valor) => Number(valor) <= ABONO_MAXIMO, `El monto máximo por abono es ${formatearMonto(ABONO_MAXIMO)}.`),
  )
  .transform(Number);

export const esquemaAbono = z.object({
  monto: esquemaMontoAbono,
  concepto: z
    .string()
    .trim()
    .min(1, 'Escribe el concepto.')
    .min(3, LARGO_CONCEPTO)
    .max(120, LARGO_CONCEPTO)
    .regex(TEXTO_LIBRE, "El concepto solo puede tener letras, números, espacios y . , # ' / & ( ) -"),
});

export type EntradaAbono = z.input<typeof esquemaAbono>;
export type Abono = z.output<typeof esquemaAbono>;

/** El monto escrito si ya es válido, para la vista previa; `null` mientras no lo es. */
export function montoValido(texto: string): number | null {
  const resultado = esquemaMontoAbono.safeParse(texto);
  return resultado.success ? resultado.data : null;
}
