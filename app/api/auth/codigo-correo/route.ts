import type { NextRequest } from 'next/server';
import { enviarCodigo } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => enviarCodigo(r);
