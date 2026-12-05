import type { Metadata } from 'next';
import { PanelSeguridad } from '@/funcionalidades/seguridad/componentes/PanelSeguridad';

export const metadata: Metadata = { title: 'Seguridad' };

export default function PaginaSeguridad() {
  return <PanelSeguridad />;
}
