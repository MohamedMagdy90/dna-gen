import { NextResponse } from 'next/server';
import { getCompanyStats } from '@/lib/database/companies';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const stats = await getCompanyStats();
    return NextResponse.json(stats);
  } catch (error) {
    console.error('Error fetching stats:', error);
    return NextResponse.json({ error: 'Failed to fetch stats' }, { status: 500 });
  }
}
