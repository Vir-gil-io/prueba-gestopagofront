import { hashKey, MutationCache, QueryCache, QueryClient, type QueryKey } from '@tanstack/react-query';
import { ErrorApi, sesionTerminada } from './ErrorApi';

/** Opciones propias que las consultas y mutaciones pueden declarar en `meta`. */
export interface MetaPeticion extends Record<string, unknown> {
  /** `false` en login y verificación: ahí un 401 es un error del formulario, no una sesión vencida. */
  manejarSesion?: boolean;
  /** El latido corre en segundo plano y no debe mostrar "Despertando el servidor". */
  silenciarAvisoLento?: boolean;
}

declare module '@tanstack/react-query' {
  interface Register {
    queryMeta: MetaPeticion;
    mutationMeta: MetaPeticion;
  }
}

export const CLAVE_SESION: QueryKey = ['sesion'];

const REINTENTOS_MAXIMOS = 2;

/** Solo se reintentan las lecturas que fallaron por el servidor o por la red. */
export function reintentarConsulta(fallas: number, error: unknown): boolean {
  return fallas < REINTENTOS_MAXIMOS && error instanceof ErrorApi && (error.status >= 500 || error.status === 0);
}

function irA(url: string) {
  // Navegación completa: descarta en memoria los datos de la sesión que terminó.
  window.location.replace(url);
}

/**
 * QueryClient de la aplicación. Una sesión terminada (401, o 403 por usuario inactivo) lleva a /ingresar con el
 * motivo, una sola vez aunque fallen varias peticiones a la vez.
 */
export function crearClienteConsultas(redirigir: (url: string) => void = irA): QueryClient {
  let redirigiendo = false;

  const alFallar = (error: unknown, meta: MetaPeticion | undefined) => {
    if (meta?.manejarSesion === false || redirigiendo || !sesionTerminada(error)) {
      return;
    }
    redirigiendo = true;
    redirigir(`/ingresar?motivo=${encodeURIComponent(error.tipo)}`);
  };

  // Spring cuenta como actividad toda petición con sesión salvo el latido; así, si la persona sigue usando la
  // aplicación, el aviso de inactividad se va sin esperar al siguiente latido.
  const registrarActividad = () => {
    cliente.setQueryData<{ ultimoUso: string }>(CLAVE_SESION, (sesion) =>
      sesion ? { ...sesion, ultimoUso: new Date().toISOString() } : sesion,
    );
  };

  const cliente: QueryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error, consulta) => alFallar(error, consulta.meta),
      onSuccess: (_datos, consulta) => {
        if (consulta.queryHash !== hashKey(CLAVE_SESION)) {
          registrarActividad();
        }
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, _variables, _resultado, mutacion) => alFallar(error, mutacion.meta),
      onSuccess: () => registrarActividad(),
    }),
    defaultOptions: {
      queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: reintentarConsulta },
      mutations: { retry: false },
    },
  });
  return cliente;
}
