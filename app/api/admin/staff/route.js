import { NextResponse } from 'next/server';
import { addStaff } from '@/lib/mysqlService.server';

export async function POST(request) {
  try {
    const body = await request.json();
    await addStaff(body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST staff error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
