import { NextResponse } from 'next/server';
import { 
  getReservations, 
  getUnits, 
  getLogs, 
  getStaff, 
  getAccounts 
} from '@/lib/mysqlService.server';

export async function GET() {
  try {
    const [reservations, units, logs, staff, accounts] = await Promise.all([
      getReservations(),
      getUnits(),
      getLogs(),
      getStaff(),
      getAccounts()
    ]);
    return NextResponse.json({
      reservations,
      units,
      logs,
      staff,
      accounts
    });
  } catch (error) {
    console.error('GET admin pending data error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
