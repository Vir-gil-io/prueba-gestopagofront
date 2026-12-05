import type { NextRequest } from 'next/server';
import { verificar } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => verificar(r);
