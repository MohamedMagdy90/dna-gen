import { NextRequest, NextResponse } from 'next/server';
import { updateCompany, getCompanyById } from '@/lib/database/companies';
import { getSession } from '@/lib/auth/session';
import { createServerClient } from '@/lib/database/supabase';
import { logActivity } from '@/lib/database/activity-log';
import { LeadStatus } from '@/types';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { status, notes, deal_value, proposal_value } = body;

    if (!status || !['new', 'contacted', 'qualified', 'proposal', 'won', 'lost'].includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
    }

    // Validate deal_value is provided when status is "won"
    if (status === 'won' && (!deal_value || deal_value <= 0)) {
      return NextResponse.json({ error: 'Deal value is required when marking a lead as Won' }, { status: 400 });
    }

    // Validate proposal_value is provided when status is "proposal"
    if (status === 'proposal' && (!proposal_value || proposal_value <= 0)) {
      return NextResponse.json({ error: 'Proposal value is required when marking a lead as Proposal' }, { status: 400 });
    }

    // Get current company data to track old status
    const currentCompany = await getCompanyById(id);
    const oldStatus = currentCompany.status;
    const hadDealValue = currentCompany.deal_value;
    const hadProposalValue = currentCompany.proposal_value;

    // Check if the lead is assigned to the current user
    if (!currentCompany.assigned_to_user_id) {
      return NextResponse.json({ error: 'Lead must be assigned before status can be updated' }, { status: 403 });
    }
    if (currentCompany.assigned_to_user_id !== session.userId) {
      return NextResponse.json({ error: 'Only the assigned user can update the status' }, { status: 403 });
    }

    // Update the company status and deal_value/proposal_value if provided
    const updateData: {
      status: LeadStatus;
      deal_value?: number | null;
      proposal_value?: number | null;
    } = {
      status: status as LeadStatus,
    };

    // If changing TO "won", set the deal_value
    if (status === 'won' && deal_value) {
      updateData.deal_value = deal_value;
    }

    // If changing TO "proposal", set the proposal_value
    if (status === 'proposal' && proposal_value) {
      updateData.proposal_value = proposal_value;
    }

    // If changing FROM "won" to any other status, clear the deal_value
    if (oldStatus === 'won' && status !== 'won') {
      updateData.deal_value = null;
    }

    // If changing FROM "proposal" to any other status, clear the proposal_value
    if (oldStatus === 'proposal' && status !== 'proposal') {
      updateData.proposal_value = null;
    }

    const updatedCompany = await updateCompany(id, updateData);

    // Log status change in history table
    const supabase = createServerClient();
    const historyRecord: {
      company_id: string;
      user_id: string;
      user_name: string;
      old_status: string | null;
      new_status: string;
      notes: string | null;
      deal_value?: number;
      proposal_value?: number;
    } = {
      company_id: id,
      user_id: session.userId,
      user_name: session.fullName,
      old_status: oldStatus || null,
      new_status: status,
      notes: notes || null,
    };

    if (status === 'won' && deal_value) {
      historyRecord.deal_value = deal_value;
    }

    if (status === 'proposal' && proposal_value) {
      historyRecord.proposal_value = proposal_value;
    }

    const { error: historyError } = await supabase
      .from('status_history')
      .insert(historyRecord);

    if (historyError) {
      console.error('Error logging status change:', historyError);
      // Don't fail the request if history logging fails
    }

    // Log activity
    const statusLabel = { new: 'New', contacted: 'Contacted', qualified: 'Qualified', proposal: 'Proposal', won: 'Won', lost: 'Lost' };
    const activityMetadata: {
      old_status: string | undefined;
      new_status: string;
      notes?: string;
      deal_value?: number;
      deal_value_cleared?: boolean;
      previous_deal_value?: number;
      proposal_value?: number;
      proposal_value_cleared?: boolean;
      previous_proposal_value?: number;
    } = {
      old_status: oldStatus,
      new_status: status,
      notes,
    };

    const descriptionParts = [notes || `Status updated from ${oldStatus || 'N/A'} to ${status}`];

    // If changing TO "proposal", log the proposal_value
    if (status === 'proposal' && proposal_value) {
      activityMetadata.proposal_value = proposal_value;
      descriptionParts.push(`Proposal value: ${proposal_value.toLocaleString()}`);
    }

    // If changing TO "won", log the deal_value
    if (status === 'won' && deal_value) {
      activityMetadata.deal_value = deal_value;
      descriptionParts.push(`Deal value: ${deal_value.toLocaleString()}`);
    }

    // If changing FROM "proposal" to another status, log that proposal_value was cleared
    if (oldStatus === 'proposal' && status !== 'proposal' && hadProposalValue) {
      activityMetadata.proposal_value_cleared = true;
      activityMetadata.previous_proposal_value = hadProposalValue;
      descriptionParts.push(`Previous proposal value (${hadProposalValue.toLocaleString()}) has been cleared`);
    }

    // If changing FROM "won" to another status, log that deal_value was cleared
    if (oldStatus === 'won' && status !== 'won' && hadDealValue) {
      activityMetadata.deal_value_cleared = true;
      activityMetadata.previous_deal_value = hadDealValue;
      descriptionParts.push(`Previous deal value (${hadDealValue.toLocaleString()}) has been cleared`);
    }

    await logActivity({
      companyId: id,
      userId: session.userId,
      userName: session.fullName,
      activityType: 'status_changed',
      title: `Status changed to ${statusLabel[status as LeadStatus]}`,
      description: descriptionParts.join('. '),
      metadata: activityMetadata,
    });

    // Prepare response with notification about deal value or proposal value
    const response: {
      success: boolean;
      company: typeof updatedCompany;
      message?: string;
      deal_value_cleared?: boolean;
      previous_deal_value?: number;
      proposal_value_cleared?: boolean;
      previous_proposal_value?: number;
    } = {
      success: true,
      company: updatedCompany,
    };

    if (oldStatus === 'proposal' && status !== 'proposal' && hadProposalValue) {
      response.message = `Status updated successfully. Previous proposal value of ${hadProposalValue.toLocaleString()} has been cleared.`;
      response.proposal_value_cleared = true;
      response.previous_proposal_value = hadProposalValue;
    } else if (oldStatus === 'won' && status !== 'won' && hadDealValue) {
      response.message = `Status updated successfully. Previous deal value of ${hadDealValue.toLocaleString()} has been cleared.`;
      response.deal_value_cleared = true;
      response.previous_deal_value = hadDealValue;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error('Error updating company status:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update status' },
      { status: 500 }
    );
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const supabase = createServerClient();

    const { data: history, error } = await supabase
      .from('status_history')
      .select('*')
      .eq('company_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching status history:', error);
      return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
    }

    return NextResponse.json({ history: history || [] });
  } catch (error) {
    console.error('Error in GET /api/companies/[id]/status:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
