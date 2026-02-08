import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';

export async function GET() {
  try {
    const supabase = createServerClient();

    const { data: industries, error } = await supabase
      .from('industries')
      .select('*')
      .eq('apollo_supported', true)
      .order('display_order');

    if (error) {
      console.error('Error fetching industries:', error);
      return NextResponse.json({ error: 'Failed to fetch industries' }, { status: 500 });
    }

    return NextResponse.json(industries || []);
  } catch (error) {
    console.error('Error in industries API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
