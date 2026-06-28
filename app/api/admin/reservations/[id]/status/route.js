import { NextResponse } from 'next/server';
import { updateReservationStatus } from '@/lib/mysqlService.server';

export async function POST(request, { params }) {
  try {
    const resolvedParams = await params;
    const id = resolvedParams.id;
    const { status } = await request.json();
    await updateReservationStatus(id, status);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST reservation status error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
