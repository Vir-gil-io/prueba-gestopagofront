'use client';

import { EstadoError } from '@/compartido/ui/EstadoError';

/** Falla inesperada al mostrar una pantalla. `retry` vuelve a pedir y pintar el segmento. */
export default function ErrorDePantalla({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="contenido" tabIndex={-1}>
      <EstadoError mensaje="No pudimos mostrar esta pantalla." onReintentar={retry} />
    </main>
  );
}
