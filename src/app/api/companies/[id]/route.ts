import { NextResponse } from 'next/server';
import { getSession, requirePermission } from '@/lib/auth/session';
import { deleteCompany } from '@/lib/database/companies';

// DELETE /api/companies/[id] - Delete a company
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    requirePermission(session, 'canDeleteLeads');

    const { id } = await params;
    await deleteCompany(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete company error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete company' },
      { status: error instanceof Error && error.message === 'Unauthorized' ? 401 :
                error instanceof Error && error.message.includes('Forbidden') ? 403 : 500 }
    );
  }
}
