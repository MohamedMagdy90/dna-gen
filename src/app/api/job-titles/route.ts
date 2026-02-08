import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';

export async function GET() {
  try {
    const supabase = createServerClient();

    const { data: jobTitles, error } = await supabase
      .from('job_titles')
      .select('*')
      .order('display_order');

    if (error) {
      console.error('Error fetching job titles:', error);
      return NextResponse.json({ error: 'Failed to fetch job titles' }, { status: 500 });
    }

    return NextResponse.json(jobTitles || []);
  } catch (error) {
    console.error('Error in job titles API:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
