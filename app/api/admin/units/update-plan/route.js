import { NextResponse } from 'next/server';
import { updateUnitPlan } from '@/lib/mysqlService.server';

async function handleRequest(request) {
  try {
    const body = await request.json();
    const { unitId, planStartDate, planExpiryDate } = body;
    
    if (!unitId) {
      return new NextResponse(JSON.stringify({ error: 'Missing unitId' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    await updateUnitPlan(unitId, planStartDate, planExpiryDate);
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update plan error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

export async function POST(request) {
  return handleRequest(request);
}

export async function PUT(request) {
  return handleRequest(request);
}
