import { NextResponse } from 'next/server';
import { getAvailableUnits } from '@/lib/mysqlService.server';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    if (!startDate || !endDate) {
      return NextResponse.json({ error: 'Missing start_date or end_date query parameters' }, { status: 400 });
    }

    const available = await getAvailableUnits(startDate, endDate);
    return NextResponse.json({ availableCount: available.length });
  } catch (error) {
    console.error('Error calculating available count:', error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
