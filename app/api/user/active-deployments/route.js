import { NextResponse } from 'next/server';
import { getUserActiveDeployments } from '@/lib/mysqlService.server';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestor = searchParams.get('requestor');
    
    if (!requestor) {
      return new NextResponse(JSON.stringify({ error: 'Missing requestor parameter' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const data = await getUserActiveDeployments(requestor);
    
    return new NextResponse(JSON.stringify(data), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store, max-age=0, must-revalidate',
      },
    });
  } catch (error) {
    console.error('GET active deployments error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
