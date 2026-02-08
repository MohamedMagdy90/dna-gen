import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';

export async function GET() {
  try {
    const supabase = createServerClient();

    const { data: countries, error } = await supabase
      .from('countries')
      .select('*')
      .eq('apollo_supported', true)
      .order('name');

    if (error) {
      console.error('Error fetching countries:', error);
      return NextResponse.json({ error: 'Failed to fetch countries' }, { status: 500 });
    }

    return NextResponse.json(countries || []);
  } catch (error) {
    console.error('Error in countries API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
