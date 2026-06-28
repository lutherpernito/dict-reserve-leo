import { NextResponse } from 'next/server';
import { getReservations } from '@/lib/mysqlService.server';

export async function GET() {
  try {
    const data = await getReservations();
    return NextResponse.json(data);
  } catch (error) {
    console.error('GET reservations error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
