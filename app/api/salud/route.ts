import { NextResponse } from 'next/server';

/** Health check de Railway. No depende de Spring: si Render duerme, el web sigue "vivo". */
export function GET(): NextResponse {
  return NextResponse.json({ estado: 'ok' }, { headers: { 'Cache-Control': 'no-store' } });
}
