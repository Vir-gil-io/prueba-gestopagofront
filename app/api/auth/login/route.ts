import type { NextRequest } from 'next/server';
import { iniciar } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => iniciar(r);
