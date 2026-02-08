import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';

export async function POST() {
  try {
    console.log('🗑️  [CLEAR DATA] Deleting all leads...');

    // Delete contacts first (due to foreign key constraint)
    const { error: contactsError } = await supabase
      .from('contacts')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (contactsError) {
      console.error('❌ [CLEAR DATA] Error deleting contacts:', contactsError);
      return NextResponse.json(
        { error: 'Failed to delete contacts', details: contactsError.message },
        { status: 500 }
      );
    }

    // Delete companies
    const { error: companiesError } = await supabase
      .from('companies')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (companiesError) {
      console.error('❌ [CLEAR DATA] Error deleting companies:', companiesError);
      return NextResponse.json(
        { error: 'Failed to delete companies', details: companiesError.message },
        { status: 500 }
      );
    }

    console.log('✅ [CLEAR DATA] All data cleared successfully');

    return NextResponse.json({
      success: true,
      message: 'All leads deleted successfully',
    });

  } catch (error) {
    console.error('❌ [CLEAR DATA] Fatal error:', error);
    return NextResponse.json(
      {
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
}
