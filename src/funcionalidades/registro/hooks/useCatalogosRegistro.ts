import { queryOptions, useQuery } from '@tanstack/react-query';
import { CINCO_DIGITOS } from '@/compartido/validacion/reglas';
import { consultarCodigoPostal, consultarEstados, consultarPaises } from '../api/registro';

/** Países y estados no cambian mientras la página está abierta: se piden una sola vez. */
export const consultaPaises = queryOptions({
  queryKey: ['catalogos', 'paises'],
  queryFn: ({ signal }) => consultarPaises(signal),
  staleTime: Infinity,
});

export const consultaEstados = queryOptions({
  queryKey: ['catalogos', 'estados'],
  queryFn: ({ signal }) => consultarEstados(signal),
  staleTime: Infinity,
});

/**
 * SEPOMEX de un código postal; cada código se pide una vez. Sin reintentos: un 404 no cambia al repetirlo y con
 * un 503 la persona debe poder capturar a mano sin esperar.
 */
export function consultaCodigoPostal(codigoPostal: string) {
  return queryOptions({
    queryKey: ['catalogos', 'codigo-postal', codigoPostal],
    queryFn: ({ signal }) => consultarCodigoPostal(codigoPostal, signal),
    staleTime: Infinity,
    retry: false,
  });
}

export function usePaises() {
  return useQuery(consultaPaises);
}

export function useEstados() {
  return useQuery(consultaEstados);
}

/** Solo consulta con 5 dígitos y con México como país. */
export function useCodigoPostal(codigoPostal: string, enMexico: boolean) {
  return useQuery({ ...consultaCodigoPostal(codigoPostal), enabled: enMexico && CINCO_DIGITOS.test(codigoPostal) });
}
