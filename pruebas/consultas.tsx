import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { crearClienteConsultas } from '@/compartido/http/clienteConsultas';

/** QueryClient nuevo por prueba, con la redirección espiada. */
export function crearEnvoltorio() {
  const redirigir = vi.fn();
  const cliente = crearClienteConsultas(redirigir);
  function Envoltorio({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={cliente}>{children}</QueryClientProvider>;
  }
  return { Envoltorio, cliente, redirigir };
}

/** Respuesta JSON para sustituir fetch. */
export function respuestaJson(cuerpo: unknown, status = 200, encabezados: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json', ...encabezados } });
}
