import type { NextRequest } from 'next/server';
import { consultarSesion } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => consultarSesion(r);
