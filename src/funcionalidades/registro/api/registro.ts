import type { CodigoPostal, Estado, Pais, RegistroCliente } from '@/compartido/contrato/clientes';
import { pedir } from '@/compartido/http/api';

export function registrarCliente(solicitud: RegistroCliente): Promise<{ listo: true }> {
  return pedir('/api/clientes', solicitud);
}

export function consultarPaises(signal?: AbortSignal): Promise<Pais[]> {
  return pedir('/api/catalogos/paises/consulta', {}, { signal });
}

export function consultarEstados(signal?: AbortSignal): Promise<Estado[]> {
  return pedir('/api/catalogos/estados/consulta', {}, { signal });
}

export function consultarCodigoPostal(codigoPostal: string, signal?: AbortSignal): Promise<CodigoPostal> {
  return pedir('/api/catalogos/codigos-postales/consulta', { codigoPostal }, { signal });
}
