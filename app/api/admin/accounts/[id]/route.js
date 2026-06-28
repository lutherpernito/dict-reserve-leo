import { NextResponse } from 'next/server';
import { deleteAccount } from '@/lib/mysqlService.server';

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    await deleteAccount(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE account error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
