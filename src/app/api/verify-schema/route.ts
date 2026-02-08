import { NextResponse } from 'next/server';
import { supabase } from '@/lib/database/supabase';

export async function GET() {
  try {
    console.log('🔍 Verifying Supabase schema...');

    // Test 1: Check if companies table exists and is accessible
    const { data: companiesTest, error: companiesError } = await supabase
      .from('companies')
      .select('*')
      .limit(1);

    // Test 2: Check if contacts table exists and is accessible
    const { data: contactsTest, error: contactsError } = await supabase
      .from('contacts')
      .select('*')
      .limit(1);

    // Test 3: Try to insert a test company to verify all columns exist
    const testCompany = {
      name: 'Test Company',
      source: 'Schema Verification',
      industry: 'Testing',
      employee_count: 100,
      revenue: 1000000,
      website: 'https://test.com',
      technologies: 'Test Tech',
      country: 'Saudi Arabia',
      lead_score: 50,
    };

    const { data: insertTest, error: insertError } = await supabase
      .from('companies')
      .insert(testCompany)
      .select()
      .single();

    // If insert succeeded, delete the test record
    if (insertTest && !insertError) {
      await supabase
        .from('companies')
        .delete()
        .eq('id', insertTest.id);
    }

    const results = {
      timestamp: new Date().toISOString(),
      tests: {
        companiesTableExists: !companiesError,
        contactsTableExists: !contactsError,
        canInsertCompany: !insertError,
      },
      errors: {
        companies: companiesError ? {
          code: companiesError.code,
          message: companiesError.message,
          details: companiesError.details,
        } : null,
        contacts: contactsError ? {
          code: contactsError.code,
          message: contactsError.message,
          details: contactsError.details,
        } : null,
        insert: insertError ? {
          code: insertError.code,
          message: insertError.message,
          details: insertError.details,
        } : null,
      },
      counts: {
        companies: companiesTest?.length || 0,
        contacts: contactsTest?.length || 0,
      }
    };

    const allTestsPassed = results.tests.companiesTableExists &&
                          results.tests.contactsTableExists &&
                          results.tests.canInsertCompany;

    console.log('Schema verification results:', JSON.stringify(results, null, 2));

    if (allTestsPassed) {
      return NextResponse.json({
        status: 'success',
        message: '✅ Schema is correctly configured!',
        ...results
      });
    } else {
      return NextResponse.json({
        status: 'error',
        message: '❌ Schema has issues. Please run the SQL setup script in Supabase.',
        ...results
      }, { status: 500 });
    }

  } catch (error) {
    console.error('❌ Schema verification failed:', error);
    return NextResponse.json({
      status: 'error',
      message: 'Failed to verify schema',
      error: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
