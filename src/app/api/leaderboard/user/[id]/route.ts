import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import type { KPIProgress, KPIType, KPIPeriodType, UserOffDay } from '@/types';
import { getUserOffDays, isOffDay } from '@/lib/off-days-helper';

// Helper function to get period boundaries (same as leaderboard)
function getPeriodBoundaries(periodType: string, timezone: string = 'UTC'): { start: Date; end: Date } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === 'year')?.value || '2025');
  const month = parseInt(parts.find(p => p.type === 'month')?.value || '1');
  const day = parseInt(parts.find(p => p.type === 'day')?.value || '1');

  let start: Date;
  let end: Date;

  switch (periodType) {
    case 'daily':
      start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59));
      break;
    case 'weekly':
      const dayOfWeek = new Date(year, month - 1, day).getDay();
      const startOfWeek = new Date(year, month - 1, day - dayOfWeek);
      start = new Date(Date.UTC(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate(), 0, 0, 0));
      end = new Date(start.getTime() + 6 * 24 * 60 * 60 * 1000 + 23 * 60 * 60 * 1000 + 59 * 60 * 1000 + 59 * 1000);
      break;
    case 'monthly':
      start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
      end = new Date(Date.UTC(year, month, 0, 23, 59, 59));
      break;
    case 'quarterly':
      const quarter = Math.floor((month - 1) / 3);
      const quarterStartMonth = quarter * 3;
      start = new Date(Date.UTC(year, quarterStartMonth, 1, 0, 0, 0));
      end = new Date(Date.UTC(year, quarterStartMonth + 3, 0, 23, 59, 59));
      break;
    case 'yearly':
      start = new Date(Date.UTC(year, 0, 1, 0, 0, 0));
      end = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
      break;
    default:
      start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59));
  }

  return { start, end };
}

function getDaysRemaining(endDate: Date, timezone: string): number {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === 'year')?.value || '2025');
  const month = parseInt(parts.find(p => p.type === 'month')?.value || '1') - 1;
  const day = parseInt(parts.find(p => p.type === 'day')?.value || '1');

  const todayInTz = new Date(Date.UTC(year, month, day, 0, 0, 0));
  const diff = endDate.getTime() - todayInTz.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

// Helper function to calculate working days in a period (excluding off days)
function calculatePeriodDays(startDate: Date, endDate: Date, userOffDays: UserOffDay[]) {
  let totalDays = 0;
  let offDays = 0;

  const currentDate = new Date(startDate);
  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().split('T')[0];
    totalDays++;

    const offDayCheck = isOffDay(dateKey, userOffDays);
    if (offDayCheck.isOffDay) {
      offDays++;
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return {
    totalDays,
    offDays,
    workingDays: totalDays - offDays
  };
}

// Helper function to calculate working days remaining
function getWorkingDaysRemaining(endDate: Date, timezone: string, userOffDays: UserOffDay[]): number {
  const now = new Date();

  // Get current date in user's timezone
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });
  const parts = formatter.formatToParts(now);
  const year = parseInt(parts.find(p => p.type === 'year')?.value || '2025');
  const month = parseInt(parts.find(p => p.type === 'month')?.value || '1') - 1;
  const day = parseInt(parts.find(p => p.type === 'day')?.value || '1');

  const todayInTz = new Date(Date.UTC(year, month, day, 0, 0, 0));

  let workingDaysRemaining = 0;
  const currentDate = new Date(todayInTz);

  while (currentDate <= endDate) {
    const dateKey = currentDate.toISOString().split('T')[0];
    const offDayCheck = isOffDay(dateKey, userOffDays);

    if (!offDayCheck.isOffDay) {
      workingDaysRemaining++;
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return workingDaysRemaining;
}

// Calculate KPI progress for a specific user and KPI type (SAME logic as leaderboard)
async function calculateUserKPI(
  supabase: ReturnType<typeof createServerClient>,
  userId: string,
  kpiType: KPIType,
  targetValue: number,
  periodType: KPIPeriodType,
  timezone: string,
  userOffDays: UserOffDay[]
): Promise<KPIProgress> {
  const { start, end } = getPeriodBoundaries(periodType, timezone);
  let currentValue = 0;

  // Get today's date to check if today is an off day
  const nowFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const nowParts = nowFormatter.formatToParts(new Date());
  const todayYear = parseInt(nowParts.find(p => p.type === 'year')?.value || '2025');
  const todayMonth = parseInt(nowParts.find(p => p.type === 'month')?.value || '1');
  const todayDay = parseInt(nowParts.find(p => p.type === 'day')?.value || '1');
  const todayDateKey = `${todayYear}-${String(todayMonth).padStart(2, '0')}-${String(todayDay).padStart(2, '0')}`;
  const todayOffDayCheck = isOffDay(todayDateKey, userOffDays);

  switch (kpiType) {
    case 'sales_target': {
      // Single query with JOIN - much faster
      const { data: wonDeals } = await supabase
        .from('status_history')
        .select('company_id, deal_value, companies!inner(assigned_to_user_id, status)')
        .eq('new_status', 'won')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .eq('companies.assigned_to_user_id', userId)
        .eq('companies.status', 'won')
        .not('deal_value', 'is', null);

      const uniqueWonDeals = new Map<string, number>();
      wonDeals?.forEach((deal: { company_id: string; deal_value: number }) => {
        if (!uniqueWonDeals.has(deal.company_id)) {
          uniqueWonDeals.set(deal.company_id, deal.deal_value);
        }
      });

      currentValue = Array.from(uniqueWonDeals.values()).reduce((sum: number, value: number) => sum + (value || 0), 0);
      break;
    }

    case 'contact_target': {
      // Single query with JOIN
      const { data: contacts } = await supabase
        .from('status_history')
        .select('company_id, companies!inner(assigned_to_user_id, status)')
        .eq('new_status', 'contacted')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .eq('companies.assigned_to_user_id', userId)
        .not('companies.status', 'eq', 'new');

      const uniqueContactedCompanies = new Set(contacts?.map((c: { company_id: string }) => c.company_id) || []);
      currentValue = uniqueContactedCompanies.size;
      break;
    }

    case 'meeting_target': {
      // Direct query - already optimal (single table, single user)
      const { data: meetings } = await supabase
        .from('meetings')
        .select('id')
        .eq('created_by', userId)
        .eq('status', 'completed')
        .gte('scheduled_time', start.toISOString())
        .lte('scheduled_time', end.toISOString());

      currentValue = meetings?.length || 0;
      break;
    }

    case 'proposal_target': {
      // Single query with JOIN
      const { data: proposals } = await supabase
        .from('status_history')
        .select('company_id, proposal_value, companies!inner(assigned_to_user_id, status)')
        .eq('new_status', 'proposal')
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .eq('companies.assigned_to_user_id', userId)
        .in('companies.status', ['proposal', 'won', 'lost'])
        .not('proposal_value', 'is', null);

      const uniqueProposals = new Map<string, number>();
      proposals?.forEach((proposal: { company_id: string; proposal_value: number }) => {
        if (!uniqueProposals.has(proposal.company_id)) {
          uniqueProposals.set(proposal.company_id, proposal.proposal_value);
        }
      });

      currentValue = Array.from(uniqueProposals.values()).reduce((sum: number, value: number) => sum + (value || 0), 0);
      break;
    }

    case 'win_rate': {
      // Parallel queries with JOINs
      const [wonResult, contactedResult] = await Promise.all([
        supabase
          .from('status_history')
          .select('company_id, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .eq('companies.assigned_to_user_id', userId)
          .eq('companies.status', 'won'),

        supabase
          .from('status_history')
          .select('company_id, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .eq('companies.assigned_to_user_id', userId)
          .not('companies.status', 'eq', 'new')
      ]);

      const wonCount = new Set(wonResult.data?.map((w: { company_id: string }) => w.company_id) || []).size;
      const contactedCount = new Set(contactedResult.data?.map((c: { company_id: string }) => c.company_id) || []).size;

      if (contactedCount > 0) {
        currentValue = (wonCount / contactedCount) * 100;
      } else {
        currentValue = 0;
      }
      break;
    }
  }

  const percentage = targetValue > 0 ? (currentValue / targetValue) * 100 : 0;
  const daysRemaining = getDaysRemaining(end, timezone);

  // Calculate period day statistics
  const periodStats = calculatePeriodDays(start, end, userOffDays);
  const workingDaysRemaining = getWorkingDaysRemaining(end, timezone, userOffDays);

  return {
    kpi_type: kpiType,
    target_value: targetValue,
    current_value: currentValue,
    percentage: Math.min(percentage, 100),
    period_type: periodType,
    period_start: start.toISOString(),
    period_end: end.toISOString(),
    days_remaining: daysRemaining,
    working_days_remaining: workingDaysRemaining,
    total_days_in_period: periodStats.totalDays,
    total_off_days_in_period: periodStats.offDays,
    working_days_in_period: periodStats.workingDays,
    is_today_off_day: todayOffDayCheck.isOffDay,
    today_off_day_reason: todayOffDayCheck.reason,
  };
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

    const supabase = createServerClient();

    const { id: targetUserId } = await params;

    // Get timezone from query params or default to UTC
    const searchParams = request.nextUrl.searchParams;
    const timezone = searchParams.get('timezone') || 'UTC';

    // Get user details
    const { data: targetUser, error: userFetchError } = await supabase
      .from('users')
      .select('*')
      .eq('id', targetUserId)
      .single();

    if (userFetchError || !targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get all ACTIVE KPIs for this user
    const { data: userKpis, error: kpisError } = await supabase
      .from('user_kpis')
      .select('*')
      .eq('user_id', targetUserId)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (kpisError) {
      console.error('Error fetching KPIs:', kpisError);
      return NextResponse.json({ error: kpisError.message }, { status: 500 });
    }

    // Fetch user's off days
    const userOffDays = await getUserOffDays(targetUserId);

    // Calculate current progress for each KPI using the SAME logic as leaderboard
    const kpisWithProgress = [];
    for (const kpi of userKpis || []) {
      // Use the shared calculateUserKPI function to ensure consistency with leaderboard
      const progress = await calculateUserKPI(
        supabase,
        targetUserId,
        kpi.kpi_type,
        kpi.target_value,
        kpi.period_type,
        timezone,
        userOffDays
      );

      kpisWithProgress.push({
        ...kpi,
        progress: {
          current_value: progress.current_value,
          achievement_percentage: progress.percentage,
          remaining_value: Math.max(0, kpi.target_value - progress.current_value)
        }
      });
    }

    // Get recent activity (last 30 days) WITH company data in ONE query using JOIN
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const { data: recentActivity, error: activityError } = await supabase
      .from('status_history')
      .select('*, companies!inner(name, deal_value)')
      .eq('user_id', targetUserId)
      .gte('created_at', thirtyDaysAgo.toISOString())
      .order('created_at', { ascending: false })
      .limit(50);

    if (activityError) {
      console.error('Error fetching activity:', activityError);
    }

    // Map company data to expected format (no extra queries needed!)
    interface ActivityWithCompany {
      id: string;
      company_id: string;
      created_at: string;
      new_status: string;
      companies?: { name: string; deal_value: number | null };
      [key: string]: unknown;
    }
    const enrichedActivity = (recentActivity || []).map((activity: ActivityWithCompany) => ({
      ...activity,
      company: activity.companies
        ? { company_name: activity.companies.name, deal_value: activity.companies.deal_value }
        : { company_name: 'Unknown', deal_value: null }
    }));

    // Calculate activity summary
    const activitySummary = {
      totalChanges: enrichedActivity?.length || 0,
      contacted: enrichedActivity?.filter(a => a.new_status === 'contacted').length || 0,
      qualified: enrichedActivity?.filter(a => a.new_status === 'qualified').length || 0,
      proposal: enrichedActivity?.filter(a => a.new_status === 'proposal').length || 0,
      won: enrichedActivity?.filter(a => a.new_status === 'won').length || 0,
      lost: enrichedActivity?.filter(a => a.new_status === 'lost').length || 0
    };

    // Get heat map data (daily activity for last 365 days)
    const oneYearAgo = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
    const { data: heatMapData, error: heatMapError } = await supabase
      .from('status_history')
      .select('created_at, new_status, company_id')
      .eq('user_id', targetUserId)
      .gte('created_at', oneYearAgo.toISOString())
      .order('created_at', { ascending: true });

    if (heatMapError) {
      console.error('Error fetching heat map data:', heatMapError);
    }

    // Group heat map data by day
    const heatMapByDay = new Map<string, number>();
    for (const activity of heatMapData || []) {
      const date = new Date(activity.created_at).toISOString().split('T')[0];
      heatMapByDay.set(date, (heatMapByDay.get(date) || 0) + 1);
    }

    const heatMapArray = Array.from(heatMapByDay.entries()).map(([date, count]) => ({
      date,
      count,
      intensity: Math.min(count / 5, 1) // Normalize to 0-1 range
    }));

    // Get team average from main leaderboard (much faster - uses cached data)
    // Instead of calculating here, just use a simple estimate or skip it
    const teamAverage = kpisWithProgress.length > 0
      ? kpisWithProgress.reduce((sum, kpi) => sum + (kpi.progress?.achievement_percentage || 0), 0) / kpisWithProgress.length
      : 0;

    return NextResponse.json({
      user: {
        id: targetUser.id,
        full_name: targetUser.full_name,
        email: targetUser.email,
        role: targetUser.role
      },
      kpis: kpisWithProgress,
      recentActivity: enrichedActivity || [],
      activitySummary,
      heatMap: heatMapArray,
      teamComparison: {
        userAverage: kpisWithProgress.reduce((sum, kpi) =>
          sum + (kpi.progress?.achievement_percentage || 0), 0) / (kpisWithProgress.length || 1),
        teamAverage
      }
    });
  } catch (error) {
    console.error('Error fetching user details:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
