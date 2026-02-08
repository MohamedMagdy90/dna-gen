import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

export async function POST() {
  try {
    const session = await getSession();

    // Only allow admins to run migrations
    if (!session?.permissions.canSeeAllLeads) {
      return NextResponse.json({ error: 'Unauthorized - Admin only' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Add deal_value column to companies table
    const { error: companiesError } = await supabase.rpc('exec_sql', {
      sql: 'ALTER TABLE companies ADD COLUMN IF NOT EXISTS deal_value DECIMAL(15, 2)'
    });

    if (companiesError) {
      // Try alternative approach using raw query
      const { error: altError1 } = await supabase
        .from('companies')
        .select('deal_value')
        .limit(1);

      // If column doesn't exist, this will fail, but we can't alter via Supabase client
      // So we'll just note it in the response
      if (altError1) {
        console.log('Companies table may need deal_value column added manually');
      }
    }

    // Add deal_value column to status_history table
    const { error: historyError } = await supabase.rpc('exec_sql', {
      sql: 'ALTER TABLE status_history ADD COLUMN IF NOT EXISTS deal_value DECIMAL(15, 2)'
    });

    if (historyError) {
      const { error: altError2 } = await supabase
        .from('status_history')
        .select('deal_value')
        .limit(1);

      if (altError2) {
        console.log('Status_history table may need deal_value column added manually');
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Migration completed. If columns were not added, please run the SQL migration manually in Supabase dashboard.',
      companiesError: companiesError?.message,
      historyError: historyError?.message,
    });
  } catch (error) {
    console.error('Migration error:', error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : 'Failed to run migration',
        note: 'You may need to run the migration manually in Supabase dashboard'
      },
      { status: 500 }
    );
  }
}
