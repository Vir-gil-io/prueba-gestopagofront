import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ErrorApi, sesionTerminada } from '@/compartido/http/ErrorApi';

const MENSAJE_GENERAL = 'No pudimos completar la operación. Inténtalo de nuevo.';

/**
 * Un código equivocado (422 CODIGO_INCORRECTO) va en su campo; una sesión terminada la atiende el manejador global;
 * lo demás (por ejemplo 429 DEMASIADOS_INTENTOS) se muestra en un aviso. Devuelve el texto del aviso o `null`.
 */
export function avisoDeErrorDeCodigo<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  campo: Path<T>,
): string | null {
  if (sesionTerminada(error)) {
    return null;
  }
  if (error instanceof ErrorApi && error.tipo === 'CODIGO_INCORRECTO') {
    setError(campo, { type: 'server', message: error.message }, { shouldFocus: true });
    return null;
  }
  return error instanceof ErrorApi ? error.message : MENSAJE_GENERAL;
}
