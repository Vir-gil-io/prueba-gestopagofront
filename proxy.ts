import { NextResponse, type NextRequest } from 'next/server';
import type { Rol } from '@/compartido/contrato/autenticacion';
import { construirCsp, encabezadosSeguridad } from '@/servidor/seguridad/csp';
import { destinoPorRol } from '@/servidor/seguridad/respuestas';
import { abrirSesion, COOKIE_SESION } from '@/servidor/sesion/cookies';

type Zona = { prefijo: string; rol: Rol | 'CUALQUIERA' };

const ZONAS_PROTEGIDAS: Zona[] = [
  { prefijo: '/catalogo', rol: 'CLIENTE' },
  { prefijo: '/compra', rol: 'CLIENTE' },
  { prefijo: '/historial', rol: 'CLIENTE' },
  { prefijo: '/ejecutivo', rol: 'EJECUTIVO' },
  { prefijo: '/seguridad', rol: 'CUALQUIERA' },
];

const ENTRADAS = ['/ingresar', '/registro'];

function dentroDe(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

/** A dónde redirigir, o null para seguir. Solo lee la cookie: no llama a Spring. */
async function redireccion(req: NextRequest): Promise<string | null> {
  const { pathname } = req.nextUrl;
  const zona = ZONAS_PROTEGIDAS.find((candidata) => dentroDe(pathname, candidata.prefijo));
  const esEntrada = ENTRADAS.some((entrada) => dentroDe(pathname, entrada));
  if (!zona && !esEntrada) {
    return null;
  }
  const sesion = await abrirSesion(req.cookies.get(COOKIE_SESION)?.value);
  if (!sesion) {
    return zona ? `/ingresar?siguiente=${encodeURIComponent(pathname)}` : null;
  }
  if (esEntrada) {
    return destinoPorRol(sesion.rol);
  }
  if (zona && zona.rol !== 'CUALQUIERA' && zona.rol !== sesion.rol) {
    return destinoPorRol(sesion.rol);
  }
  return null;
}

export async function proxy(req: NextRequest): Promise<NextResponse> {
  const esApi = req.nextUrl.pathname.startsWith('/api/');
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const csp = construirCsp(nonce, process.env.NODE_ENV === 'development');

  const destino = esApi ? null : await redireccion(req);
  let respuesta: NextResponse;
  if (destino) {
    respuesta = NextResponse.redirect(new URL(destino, req.url));
  } else {
    // La CSP también va en la petición: Next la lee para poner el nonce en sus propios scripts.
    const encabezados = new Headers(req.headers);
    encabezados.set('x-nonce', nonce);
    encabezados.set('Content-Security-Policy', csp);
    respuesta = NextResponse.next({ request: { headers: encabezados } });
  }

  respuesta.headers.set('Content-Security-Policy', csp);
  for (const [nombre, valor] of Object.entries(encabezadosSeguridad(process.env.NODE_ENV === 'production'))) {
    respuesta.headers.set(nombre, valor);
  }
  if (esApi) {
    respuesta.headers.set('Cache-Control', 'no-store');
  }
  return respuesta;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
