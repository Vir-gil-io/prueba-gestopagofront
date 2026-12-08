import type { NextRequest } from 'next/server';
import { atenderRuta } from '@/servidor/bff/rutas';

export async function POST(req: NextRequest, { params }: { params: Promise<{ ruta: string[] }> }) {
  return atenderRuta(req, (await params).ruta);
}
