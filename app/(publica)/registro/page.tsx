import type { Metadata } from 'next';
import { FormularioRegistro } from '@/funcionalidades/registro/componentes/FormularioRegistro';

export const metadata: Metadata = { title: 'Crea tu cuenta' };

export default function PaginaRegistro() {
  return <FormularioRegistro />;
}
