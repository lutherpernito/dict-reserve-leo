import { NextResponse } from 'next/server';
import { getUnits, getAvailableUnits, addUnit } from '@/lib/mysqlService.server';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    
    const startDate = searchParams.get('startDate');
    const endDate = searchParams.get('endDate');
    
    let data;
    if (status === 'Available') {
      data = await getAvailableUnits(startDate, endDate);
    } else {
      data = await getUnits();
    }
    
    return NextResponse.json(data);
  } catch (error) {
    console.error('GET units error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    await addUnit(body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('POST units error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
