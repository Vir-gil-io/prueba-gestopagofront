import type { Cliente } from '@/compartido/contrato/clientes';
import type { Pagina } from '@/compartido/contrato/comun';
import type { Cuenta, Movimiento } from '@/compartido/contrato/cuentas';
import { pedir } from '@/compartido/http/api';
import type { CriteriosClientes } from '../esquemas/busqueda';

/** Clientes y abonos por página: una tabla de escritorio con 20 renglones se lee sin paginar a cada rato. */
export const TAMANIO_TABLA = 20;

/** Movimientos recientes que se muestran por cuenta en la ficha. */
export const MOVIMIENTOS_RECIENTES = 10;

function conSenal(signal?: AbortSignal) {
  return signal ? { signal } : {};
}

/** Criterios combinables de Spring; sin criterios lista a todos los clientes. */
export function buscarClientes(criterios: CriteriosClientes, pagina: number, signal?: AbortSignal) {
  return pedir<Pagina<Cliente>>('/api/clientes/consulta', { ...criterios, pagina, tamanio: TAMANIO_TABLA }, conSenal(signal));
}

/** El cliente con ese id, o `null` si no existe. */
export async function consultarCliente(id: number, signal?: AbortSignal): Promise<Cliente | null> {
  const resultado = await pedir<Pagina<Cliente>>('/api/clientes/consulta', { id, pagina: 0, tamanio: 1 }, conSenal(signal));
  const cliente = resultado.contenido[0];
  return cliente?.id === id ? cliente : null;
}

export async function consultarCuentasDeCliente(clienteId: number, signal?: AbortSignal): Promise<Cuenta[]> {
  const resultado = await pedir<Pagina<Cuenta>>(
    '/api/cuentas/consulta',
    { clienteId, pagina: 0, tamanio: TAMANIO_TABLA },
    conSenal(signal),
  );
  return resultado.contenido;
}

/** Los movimientos más recientes de una cuenta (Spring los ordena del más reciente al más antiguo). */
export async function consultarMovimientos(numeroCuenta: string, signal?: AbortSignal): Promise<Movimiento[]> {
  const resultado = await pedir<Pagina<Movimiento>>(
    '/api/cuentas/movimientos/consulta',
    { numeroCuenta, pagina: 0, tamanio: MOVIMIENTOS_RECIENTES },
    conSenal(signal),
  );
  return resultado.contenido;
}

/** Todos los abonos hechos por ejecutivos, del más reciente al más antiguo. */
export function consultarAbonos(pagina: number, signal?: AbortSignal) {
  return pedir<Pagina<Movimiento>>(
    '/api/cuentas/movimientos/consulta',
    { tipo: 'ABONO', pagina, tamanio: TAMANIO_TABLA },
    conSenal(signal),
  );
}

export interface SolicitudAbono {
  claveIdempotencia: string;
  numeroCuenta: string;
  monto: number;
  concepto: string;
}

/** Con la misma clave y los mismos datos Spring devuelve el abono original: reintentar no suma dos veces. */
export function abonar(solicitud: SolicitudAbono) {
  return pedir<Movimiento>('/api/cuentas/abonos', solicitud);
}

/**
 * Baja lógica: Spring inactiva al usuario y sus cuentas activas y cierra su sesión. Los datos, las cuentas y los
 * movimientos se conservan. Devuelve el cliente ya dado de baja.
 */
export function darDeBajaCliente(id: number) {
  return pedir<Cliente>('/api/clientes/baja', { id });
}

/** Devuelve al cliente y a su usuario (misma contraseña); sus cuentas siguen inactivas hasta reactivarlas. */
export function reactivarCliente(id: number) {
  return pedir<Cliente>('/api/clientes/reactivacion', { id });
}

/** Pone la cuenta en ACTIVA; Spring lo rechaza si el cliente sigue dado de baja. */
export function reactivarCuenta(numeroCuenta: string) {
  return pedir<Cuenta>('/api/cuentas/reactivacion', { numeroCuenta });
}

/** Quita la app autenticadora y los códigos de recuperación del cliente y cierra su sesión. */
export function reiniciarSegundoFactor(clienteId: number) {
  return pedir<Record<string, never>>('/api/usuarios/segundo-factor/reinicio', { clienteId });
}
