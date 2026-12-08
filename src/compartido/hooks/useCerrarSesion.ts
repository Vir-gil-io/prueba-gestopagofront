'use client';

import { useMutation } from '@tanstack/react-query';
import { pedir } from '@/compartido/http/api';
import { navegarFuera } from '@/compartido/navegacion';

/** Cierra la sesión en el servidor y hace una navegación completa: descarta todo lo que quedó en memoria. */
export function useCerrarSesion() {
  return useMutation({
    mutationFn: () => pedir<Record<string, never>>('/api/auth/sesion/cierre'),
    onSuccess: () => navegarFuera('/ingresar?motivo=CIERRE'),
  });
}
