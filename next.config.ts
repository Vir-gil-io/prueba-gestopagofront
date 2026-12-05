import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // Sin mapas de código en producción: no se publica el código fuente original.
  productionBrowserSourceMaps: false,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'gestopago.portalventas.net',
        pathname: '/sistema/images/gestopago/servicios/**',
      },
    ],
  },
};

export default nextConfig;
