import { NextResponse } from 'next/server';
import { deleteStaff } from '@/lib/mysqlService.server';

export async function DELETE(request, { params }) {
  try {
    const resolvedParams = await params;
    const id = resolvedParams.id;
    await deleteStaff(id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('DELETE staff error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
