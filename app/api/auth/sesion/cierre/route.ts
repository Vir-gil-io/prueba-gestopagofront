import type { NextRequest } from 'next/server';
import { cerrar } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => cerrar(r);
