import { NextResponse } from 'next/server';
import { addReservation, getReservations } from '@/lib/mysqlService.server';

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

export async function POST(request) {
  try {
    const body = await request.json();
    await addReservation(body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST reservation error:', error);
    if (error.message.includes('already been reserved')) {
      return new NextResponse(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
