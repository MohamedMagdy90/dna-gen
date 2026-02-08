import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const countryId = searchParams.get('country_id');

    const supabase = createServerClient();

    let query = supabase
      .from('cities')
      .select('*')
      .order('name');

    // Filter by country if provided
    if (countryId) {
      query = query.eq('country_id', countryId);
    }

    const { data: cities, error } = await query;

    if (error) {
      console.error('Error fetching cities:', error);
      return NextResponse.json({ error: 'Failed to fetch cities' }, { status: 500 });
    }

    return NextResponse.json(cities || []);
  } catch (error) {
    console.error('Error in cities API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
