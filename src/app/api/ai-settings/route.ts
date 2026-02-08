import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Fetch AI settings for the current user
    const { data: settings, error } = await supabase
      .from('ai_settings')
      .select('gemini_api_key')
      .eq('user_id', session.userId)
      .single();

    if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.error('Error fetching AI settings:', error);
      return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
    }

    return NextResponse.json({
      gemini_api_key: settings?.gemini_api_key || '',
    });
  } catch (error) {
    console.error('Error in GET /api/ai-settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { gemini_api_key } = await request.json();

    if (!gemini_api_key || typeof gemini_api_key !== 'string') {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 400 });
    }

    const supabase = createServerClient();

    // Upsert AI settings for the current user
    const { error } = await supabase
      .from('ai_settings')
      .upsert(
        {
          user_id: session.userId,
          gemini_api_key: gemini_api_key.trim(),
          updated_at: new Date().toISOString(),
        },
        {
          onConflict: 'user_id',
        }
      );

    if (error) {
      console.error('Error saving AI settings:', error);
      return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in POST /api/ai-settings:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
