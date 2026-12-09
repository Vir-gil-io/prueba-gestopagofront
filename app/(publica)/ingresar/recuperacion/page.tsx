import type { Metadata } from 'next';
import { RecuperacionContrasena } from '@/funcionalidades/autenticacion/componentes/RecuperacionContrasena';

export const metadata: Metadata = { title: 'Restablecer contraseña' };

export default function PaginaRecuperacion() {
  return <RecuperacionContrasena />;
}
