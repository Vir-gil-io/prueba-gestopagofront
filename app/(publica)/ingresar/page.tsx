import type { Metadata } from 'next';
import { FormularioIngreso } from '@/funcionalidades/autenticacion/componentes/FormularioIngreso';

export const metadata: Metadata = { title: 'Ingresar' };

type Parametros = Record<string, string | string[] | undefined>;

function uno(valor: string | string[] | undefined): string | null {
  return typeof valor === 'string' ? valor : null;
}

export default async function PaginaIngresar({ searchParams }: { searchParams: Promise<Parametros> }) {
  const parametros = await searchParams;
  return (
    <FormularioIngreso
      motivo={uno(parametros.motivo)}
      registroListo={parametros.registro === 'ok'}
      siguiente={uno(parametros.siguiente)}
    />
  );
}
