import type { NextRequest } from 'next/server';
import { reemplazar } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => reemplazar(r);
