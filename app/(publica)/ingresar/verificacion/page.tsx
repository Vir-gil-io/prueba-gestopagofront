import type { Metadata } from 'next';
import { FormularioVerificacion } from '@/funcionalidades/autenticacion/componentes/FormularioVerificacion';

export const metadata: Metadata = { title: 'Verificación' };

export default function PaginaVerificacion() {
  return <FormularioVerificacion />;
}
