import type { NextRequest } from 'next/server';
import { registrarActividad } from '@/servidor/bff/autenticacion';

export const POST = (r: NextRequest) => registrarActividad(r);
