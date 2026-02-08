import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { randomUUID } from 'crypto';

interface SavedFilter {
  id: string;
  name: string;
  filter_config: {
    filterCountry: string;
    filterCompanyName: string;
    filterPhoneEmail: string;
    filterContactMethod: string;
  };
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

// GET - Fetch all saved filters for the current user
export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    // Fetch user's saved filters from users.saved_filters JSONB column
    const { data: user, error } = await supabase
      .from('users')
      .select('saved_filters')
      .eq('id', session.userId)
      .single();

    if (error) {
      console.error('Error fetching saved filters:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const filters = (user?.saved_filters || []) as SavedFilter[];

    return NextResponse.json({ filters });
  } catch (error) {
    console.error('Error in GET /api/filters:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - Create a new saved filter
export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const body = await request.json();
    const { name, filter_config, is_default } = body;

    if (!name || !filter_config) {
      return NextResponse.json({ error: 'Name and filter_config are required' }, { status: 400 });
    }

    // Get current saved filters
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('saved_filters')
      .eq('id', session.userId)
      .single();

    if (fetchError) {
      console.error('Error fetching user filters:', fetchError);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    let filters = (user?.saved_filters || []) as SavedFilter[];

    // If setting as default, unset all other defaults
    if (is_default) {
      filters = filters.map(f => ({ ...f, is_default: false }));
    }

    // Create new filter
    const newFilter: SavedFilter = {
      id: randomUUID(),
      name,
      filter_config,
      is_default: is_default || false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Add new filter to array
    filters.push(newFilter);

    // Update user record
    const { error: updateError } = await supabase
      .from('users')
      .update({ saved_filters: filters })
      .eq('id', session.userId);

    if (updateError) {
      console.error('Error creating saved filter:', updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ filter: newFilter }, { status: 201 });
  } catch (error) {
    console.error('Error in POST /api/filters:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - Delete a saved filter
export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const { searchParams } = new URL(request.url);
    const filterId = searchParams.get('id');

    if (!filterId) {
      return NextResponse.json({ error: 'Filter ID is required' }, { status: 400 });
    }

    // Get current saved filters
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('saved_filters')
      .eq('id', session.userId)
      .single();

    if (fetchError) {
      console.error('Error fetching user filters:', fetchError);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    let filters = (user?.saved_filters || []) as SavedFilter[];

    // Remove the filter
    filters = filters.filter(f => f.id !== filterId);

    // Update user record
    const { error: updateError } = await supabase
      .from('users')
      .update({ saved_filters: filters })
      .eq('id', session.userId);

    if (updateError) {
      console.error('Error deleting saved filter:', updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error in DELETE /api/filters:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH - Update a saved filter (e.g., set as default)
export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const body = await request.json();
    const { id, name, filter_config, is_default } = body;

    if (!id) {
      return NextResponse.json({ error: 'Filter ID is required' }, { status: 400 });
    }

    // Get current saved filters
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('saved_filters')
      .eq('id', session.userId)
      .single();

    if (fetchError) {
      console.error('Error fetching user filters:', fetchError);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    let filters = (user?.saved_filters || []) as SavedFilter[];

    // Find and update the filter
    const filterIndex = filters.findIndex(f => f.id === id);
    if (filterIndex === -1) {
      return NextResponse.json({ error: 'Filter not found' }, { status: 404 });
    }

    // If setting as default, unset all other defaults
    if (is_default) {
      filters = filters.map(f => ({ ...f, is_default: false }));
    }

    // Update the filter
    filters[filterIndex] = {
      ...filters[filterIndex],
      ...(name !== undefined && { name }),
      ...(filter_config !== undefined && { filter_config }),
      ...(is_default !== undefined && { is_default }),
      updated_at: new Date().toISOString(),
    };

    // Update user record
    const { error: updateError } = await supabase
      .from('users')
      .update({ saved_filters: filters })
      .eq('id', session.userId);

    if (updateError) {
      console.error('Error updating saved filter:', updateError);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ filter: filters[filterIndex] });
  } catch (error) {
    console.error('Error in PATCH /api/filters:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
