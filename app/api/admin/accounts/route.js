import { NextResponse } from 'next/server';
import { addAccount } from '@/lib/mysqlService.server';

export async function POST(request) {
  try {
    const body = await request.json();
    await addAccount(body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST account error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
