import type { Metadata } from 'next';
import { Catalogo } from '@/funcionalidades/catalogo/componentes/Catalogo';

export const metadata: Metadata = { title: 'Catálogo' };

export default function PaginaCatalogo() {
  return <Catalogo />;
}
