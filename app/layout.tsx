import type { Metadata, Viewport } from 'next';
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from 'next/font/google';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { Proveedores } from '@/compartido/http/Proveedores';
import './globals.css';

const fuenteTexto = Atkinson_Hyperlegible_Next({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-texto',
  // Next no tiene métricas de esta familia para ajustar el respaldo; se declara uno explícito.
  adjustFontFallback: false,
  fallback: ['system-ui', 'sans-serif'],
});

const fuenteDatos = Atkinson_Hyperlegible_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--fuente-datos',
  adjustFontFallback: false,
  fallback: ['ui-monospace', 'monospace'],
});

export const metadata: Metadata = {
  title: { default: 'Ventanilla', template: '%s · Ventanilla' },
  description: 'Paga recargas y servicios desde tu cuenta.',
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#0D3B32',
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Leer los encabezados vuelve dinámica cada página: así Next pone el nonce de la CSP (proxy.ts) en sus
  // scripts. Una página estática se generaría sin nonce y la CSP la bloquearía.
  await headers();
  return (
    <html lang="es-MX" className={`${fuenteTexto.variable} ${fuenteDatos.variable}`}>
      <body>
        <a className="saltar" href="#contenido">
          Saltar al contenido
        </a>
        <Proveedores>{children}</Proveedores>
      </body>
    </html>
  );
}
