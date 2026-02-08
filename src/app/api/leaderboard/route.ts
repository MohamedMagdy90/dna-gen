import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import type { UserLeaderboardData, TeamAggregate, KPIProgress, KPIPeriodType, KPIType, UserOffDay } from '@/types';
import { getUserOffDays, isOffDay } from '@/lib/off-days-helper';

// Helper function to get period boundaries in user's timezone (same as KPI progress route)
function getPeriodBoundaries(periodType: KPIPeriodType, timezone: string): { start: Date; end: Date } {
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

  const createDateInTimezone = (y: number, m: number, d: number, h: number = 0, min: number = 0, s: number = 0): Date => {
    const utcGuess = new Date(Date.UTC(y, m - 1, d, h, min, s));

    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    const parts = formatter.formatToParts(utcGuess);
    const tzYear = parseInt(parts.find(p => p.type === 'year')?.value || String(y));
    const tzMonth = parseInt(parts.find(p => p.type === 'month')?.value || String(m));
    const tzDay = parseInt(parts.find(p => p.type === 'day')?.value || String(d));
    const tzHour = parseInt(parts.find(p => p.type === 'hour')?.value || String(h));
    const tzMin = parseInt(parts.find(p => p.type === 'minute')?.value || String(min));
    const tzSec = parseInt(parts.find(p => p.type === 'second')?.value || String(s));

    const targetTime = new Date(y, m - 1, d, h, min, s).getTime();
    const actualTime = new Date(tzYear, tzMonth - 1, tzDay, tzHour, tzMin, tzSec).getTime();
    const offsetMs = actualTime - targetTime;

    return new Date(utcGuess.getTime() - offsetMs);
  };

  let start: Date;
  let end: Date;

  switch (periodType) {
    case 'daily':
      start = createDateInTimezone(year, month, day, 0, 0, 0);
      end = createDateInTimezone(year, month, day, 23, 59, 59);
      break;
    case 'weekly':
      const currentDate = new Date(year, month - 1, day);
      const dayOfWeek = currentDate.getDay();
      const weekStart = new Date(currentDate);
      weekStart.setDate(currentDate.getDate() - dayOfWeek);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);

      start = createDateInTimezone(weekStart.getFullYear(), weekStart.getMonth() + 1, weekStart.getDate(), 0, 0, 0);
      end = createDateInTimezone(weekEnd.getFullYear(), weekEnd.getMonth() + 1, weekEnd.getDate(), 23, 59, 59);
      break;
    case 'monthly':
      const lastDay = new Date(year, month, 0).getDate();
      start = createDateInTimezone(year, month, 1, 0, 0, 0);
      end = createDateInTimezone(year, month, lastDay, 23, 59, 59);
      break;
    case 'quarterly':
      const quarter = Math.floor((month - 1) / 3);
      const quarterStartMonth = quarter * 3 + 1;
      const quarterEndMonth = quarterStartMonth + 2;
      const quarterLastDay = new Date(year, quarterEndMonth, 0).getDate();
      start = createDateInTimezone(year, quarterStartMonth, 1, 0, 0, 0);
      end = createDateInTimezone(year, quarterEndMonth, quarterLastDay, 23, 59, 59);
      break;
    case 'yearly':
      start = createDateInTimezone(year, 1, 1, 0, 0, 0);
      end = createDateInTimezone(year, 12, 31, 23, 59, 59);
      break;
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

// Calculate KPI progress for a specific user and KPI type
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
      const { data: currentlyWonCompanies } = await supabase
        .from('companies')
        .select('id')
        .eq('assigned_to_user_id', userId)
        .eq('status', 'won');

      const currentlyWonIds = currentlyWonCompanies?.map((c: { id: string }) => c.id) || [];

      if (currentlyWonIds.length > 0) {
        const { data: wonDealsInPeriod } = await supabase
          .from('status_history')
          .select('company_id, deal_value, created_at')
          .in('company_id', currentlyWonIds)
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .not('deal_value', 'is', null)
          .order('created_at', { ascending: true });

        const uniqueWonDeals = new Map<string, number>();
        wonDealsInPeriod?.forEach((deal: { company_id: string; deal_value: number; created_at: string }) => {
          if (!uniqueWonDeals.has(deal.company_id)) {
            uniqueWonDeals.set(deal.company_id, deal.deal_value);
          }
        });

        currentValue = Array.from(uniqueWonDeals.values()).reduce((sum: number, value: number) => sum + (value || 0), 0);
      }
      break;
    }

    case 'contact_target': {
      const { data: validStatusCompanies } = await supabase
        .from('companies')
        .select('id, status')
        .eq('assigned_to_user_id', userId)
        .not('status', 'eq', 'new');

      const validCompanyIds = validStatusCompanies?.map((c: { id: string; status: string }) => c.id) || [];

      if (validCompanyIds.length > 0) {
        const { data: contactedInPeriod } = await supabase
          .from('status_history')
          .select('company_id, created_at')
          .in('company_id', validCompanyIds)
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .order('created_at', { ascending: true });

        const uniqueContactedCompanies = new Set(contactedInPeriod?.map((c: { company_id: string; created_at: string }) => c.company_id) || []);
        currentValue = uniqueContactedCompanies.size;
      }
      break;
    }

    case 'meeting_target': {
      const { data: currentlyCompletedMeetings } = await supabase
        .from('meetings')
        .select('id, scheduled_time, updated_at')
        .eq('created_by', userId)
        .eq('status', 'completed');

      const completedMeetingIds = currentlyCompletedMeetings?.map((m: { id: string; scheduled_time: string; updated_at: string }) => m.id) || [];

      if (completedMeetingIds.length > 0) {
        const { data: completedInPeriod } = await supabase
          .from('meetings')
          .select('id')
          .in('id', completedMeetingIds)
          .or(`scheduled_time.gte.${start.toISOString()},updated_at.gte.${start.toISOString()}`)
          .or(`scheduled_time.lte.${end.toISOString()},updated_at.lte.${end.toISOString()}`);

        currentValue = completedInPeriod?.length || 0;
      }
      break;
    }

    case 'proposal_target': {
      const { data: currentlyValidCompanies } = await supabase
        .from('companies')
        .select('id')
        .eq('assigned_to_user_id', userId)
        .in('status', ['proposal', 'won', 'lost']);

      const currentlyValidIds = currentlyValidCompanies?.map((c: { id: string }) => c.id) || [];

      if (currentlyValidIds.length > 0) {
        const { data: proposalInPeriod } = await supabase
          .from('status_history')
          .select('company_id, proposal_value, created_at')
          .in('company_id', currentlyValidIds)
          .eq('new_status', 'proposal')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .not('proposal_value', 'is', null)
          .order('created_at', { ascending: true });

        const uniqueProposals = new Map<string, number>();
        proposalInPeriod?.forEach((proposal: { company_id: string; proposal_value: number; created_at: string }) => {
          if (!uniqueProposals.has(proposal.company_id)) {
            uniqueProposals.set(proposal.company_id, proposal.proposal_value);
          }
        });

        currentValue = Array.from(uniqueProposals.values()).reduce((sum: number, value: number) => sum + (value || 0), 0);
      }
      break;
    }

    case 'win_rate': {
      const { data: currentlyWonCompanies } = await supabase
        .from('companies')
        .select('id')
        .eq('assigned_to_user_id', userId)
        .eq('status', 'won');

      const currentlyWonIds = currentlyWonCompanies?.map((c: { id: string }) => c.id) || [];

      let wonCount = 0;
      if (currentlyWonIds.length > 0) {
        const { data: wonInPeriod } = await supabase
          .from('status_history')
          .select('company_id')
          .in('company_id', currentlyWonIds)
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString());

        wonCount = new Set(wonInPeriod?.map((w: { company_id: string }) => w.company_id) || []).size;
      }

      const { data: validStatusCompanies } = await supabase
        .from('companies')
        .select('id')
        .eq('assigned_to_user_id', userId)
        .not('status', 'eq', 'new');

      const validCompanyIds = validStatusCompanies?.map((c: { id: string }) => c.id) || [];

      let contactedCount = 0;
      if (validCompanyIds.length > 0) {
        const { data: contactedInPeriod } = await supabase
          .from('status_history')
          .select('company_id')
          .in('company_id', validCompanyIds)
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString());

        contactedCount = new Set(contactedInPeriod?.map((c: { company_id: string }) => c.company_id) || []).size;
      }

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

// GET - Get leaderboard data for all users
export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Check if user has permission to view team performance
    if (!session.permissions.canViewTeamPerformance) {
      return NextResponse.json({ error: 'Forbidden - You do not have permission to view team performance' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const timezone = searchParams.get('timezone') || 'UTC';
    const periodParam = searchParams.get('period') || 'all';
    const periodType = periodParam === 'all' ? null : (periodParam as KPIPeriodType);

    const supabase = createServerClient();

    // Fetch all users with active KPIs
    // If period is "all", fetch all active KPIs regardless of period_type
    // Otherwise, filter by the specific period_type
    let query = supabase
      .from('user_kpis')
      .select(`
        *,
        users!inner (
          id,
          full_name,
          email
        )
      `)
      .eq('is_active', true);

    if (periodType) {
      query = query.eq('period_type', periodType);
    }

    const { data: allKPIs, error: kpisError } = await query;

    if (kpisError) {
      console.error('Error fetching KPIs:', kpisError);
      return NextResponse.json({ error: 'Failed to fetch KPIs' }, { status: 500 });
    }

    // Group KPIs by user
    interface UserKPIData {
      user_id: string;
      user_name: string;
      user_email: string;
      kpis: Array<{
        user_id: string;
        kpi_type: KPIType;
        target_value: number;
        period_type: KPIPeriodType;
        is_active: boolean;
        users: { full_name: string; email: string };
      }>;
    }

    const userKPIsMap = new Map<string, UserKPIData>();
    allKPIs?.forEach((kpi: {
      user_id: string;
      kpi_type: KPIType;
      target_value: number;
      period_type: KPIPeriodType;
      is_active: boolean;
      users: { full_name: string; email: string };
    }) => {
      const userId = kpi.user_id;
      if (!userKPIsMap.has(userId)) {
        userKPIsMap.set(userId, {
          user_id: userId,
          user_name: kpi.users.full_name,
          user_email: kpi.users.email,
          kpis: [],
        });
      }
      userKPIsMap.get(userId)!.kpis.push(kpi);
    });

    // Calculate progress for each user - BATCH OPTIMIZED
    console.time('⚡ Batch KPI Calculation');
    const leaderboardData: UserLeaderboardData[] = [];

    // Prepare all KPIs for batch calculation
    const allKPIsForBatch: Array<{
      user_id: string;
      kpi_type: KPIType;
      target_value: number;
      period_type: KPIPeriodType;
      user?: { full_name: string };
    }> = [];

    for (const [userId, userData] of userKPIsMap) {
      for (const kpi of userData.kpis) {
        const kpiPeriodType = periodType || kpi.period_type;
        allKPIsForBatch.push({
          user_id: userId,
          kpi_type: kpi.kpi_type,
          target_value: kpi.target_value,
          period_type: kpiPeriodType,
          user: kpi.users
        });
      }
    }

    // Batch calculate ALL KPIs at once (instead of one by one)
    const batchResults = new Map<string, Map<KPIType, { percentage: number; currentValue: number }>>();

    // Group by KPI type and calculate in batches
    const kpisByType = new Map<KPIType, Array<{ user_id: string; target_value: number; period_type: KPIPeriodType }>>();
    for (const kpi of allKPIsForBatch) {
      if (!kpisByType.has(kpi.kpi_type)) {
        kpisByType.set(kpi.kpi_type, []);
      }
      kpisByType.get(kpi.kpi_type)!.push({
        user_id: kpi.user_id,
        target_value: kpi.target_value,
        period_type: kpi.period_type
      });
    }

    // Batch process each KPI type
    for (const [kpiType, kpis] of kpisByType.entries()) {
      const userIds = [...new Set(kpis.map(k => k.user_id))];
      const kpiMap = new Map(kpis.map(k => [k.user_id, k]));

      // Get first period type (assuming same period for all users of this KPI type)
      const { start, end } = getPeriodBoundaries(kpis[0].period_type, timezone);

      // Batch query based on KPI type
      if (kpiType === 'sales_target') {
        const { data: wonDeals } = await supabase
          .from('status_history')
          .select('company_id, deal_value, created_at, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .in('companies.assigned_to_user_id', userIds)
          .eq('companies.status', 'won')
          .not('deal_value', 'is', null);

        const userTotals = new Map<string, Map<string, number>>();
        for (const deal of wonDeals || []) {
          const companies = deal.companies as unknown as { assigned_to_user_id: string; status: string };
          const userId = companies.assigned_to_user_id;
          if (!userTotals.has(userId)) userTotals.set(userId, new Map());
          if (!userTotals.get(userId)!.has(deal.company_id)) {
            userTotals.get(userId)!.set(deal.company_id, deal.deal_value);
          }
        }

        for (const userId of userIds) {
          const kpiData = kpiMap.get(userId)!;
          const total = Array.from(userTotals.get(userId)?.values() || []).reduce((sum, val) => sum + val, 0);
          const percentage = kpiData.target_value > 0 ? (total / kpiData.target_value) * 100 : 0;

          if (!batchResults.has(userId)) batchResults.set(userId, new Map());
          batchResults.get(userId)!.set(kpiType, { percentage: Math.min(percentage, 100), currentValue: total });
        }
      } else if (kpiType === 'contact_target') {
        const { data: contacts } = await supabase
          .from('status_history')
          .select('company_id, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .in('companies.assigned_to_user_id', userIds)
          .not('companies.status', 'eq', 'new');

        const userCounts = new Map<string, Set<string>>();
        for (const contact of contacts || []) {
          const companies = contact.companies as unknown as { assigned_to_user_id: string; status: string };
          const userId = companies.assigned_to_user_id;
          if (!userCounts.has(userId)) userCounts.set(userId, new Set());
          userCounts.get(userId)!.add(contact.company_id);
        }

        for (const userId of userIds) {
          const kpiData = kpiMap.get(userId)!;
          const count = userCounts.get(userId)?.size || 0;
          const percentage = kpiData.target_value > 0 ? (count / kpiData.target_value) * 100 : 0;

          if (!batchResults.has(userId)) batchResults.set(userId, new Map());
          batchResults.get(userId)!.set(kpiType, { percentage: Math.min(percentage, 100), currentValue: count });
        }
      } else if (kpiType === 'meeting_target') {
        const { data: meetings } = await supabase
          .from('meetings')
          .select('id, created_by')
          .in('created_by', userIds)
          .eq('status', 'completed')
          .gte('scheduled_time', start.toISOString())
          .lte('scheduled_time', end.toISOString());

        const userCounts = new Map<string, number>();
        for (const meeting of meetings || []) {
          userCounts.set(meeting.created_by, (userCounts.get(meeting.created_by) || 0) + 1);
        }

        for (const userId of userIds) {
          const kpiData = kpiMap.get(userId)!;
          const count = userCounts.get(userId) || 0;
          const percentage = kpiData.target_value > 0 ? (count / kpiData.target_value) * 100 : 0;

          if (!batchResults.has(userId)) batchResults.set(userId, new Map());
          batchResults.get(userId)!.set(kpiType, { percentage: Math.min(percentage, 100), currentValue: count });
        }
      } else if (kpiType === 'proposal_target') {
        const { data: proposals } = await supabase
          .from('status_history')
          .select('company_id, proposal_value, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'proposal')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .in('companies.assigned_to_user_id', userIds)
          .in('companies.status', ['proposal', 'won', 'lost'])
          .not('proposal_value', 'is', null);

        const userTotals = new Map<string, Map<string, number>>();
        for (const proposal of proposals || []) {
          const companies = proposal.companies as unknown as { assigned_to_user_id: string; status: string };
          const userId = companies.assigned_to_user_id;
          if (!userTotals.has(userId)) userTotals.set(userId, new Map());
          if (!userTotals.get(userId)!.has(proposal.company_id)) {
            userTotals.get(userId)!.set(proposal.company_id, proposal.proposal_value);
          }
        }

        for (const userId of userIds) {
          const kpiData = kpiMap.get(userId)!;
          const total = Array.from(userTotals.get(userId)?.values() || []).reduce((sum, val) => sum + val, 0);
          const percentage = kpiData.target_value > 0 ? (total / kpiData.target_value) * 100 : 0;

          if (!batchResults.has(userId)) batchResults.set(userId, new Map());
          batchResults.get(userId)!.set(kpiType, { percentage: Math.min(percentage, 100), currentValue: total });
        }
      } else if (kpiType === 'win_rate') {
        const [wonResult, contactedResult] = await Promise.all([
          supabase
            .from('status_history')
            .select('company_id, companies!inner(assigned_to_user_id, status)')
            .eq('new_status', 'won')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString())
            .in('companies.assigned_to_user_id', userIds)
            .eq('companies.status', 'won'),

          supabase
            .from('status_history')
            .select('company_id, companies!inner(assigned_to_user_id, status)')
            .eq('new_status', 'contacted')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString())
            .in('companies.assigned_to_user_id', userIds)
            .not('companies.status', 'eq', 'new')
        ]);

        const wonByUser = new Map<string, Set<string>>();
        const contactedByUser = new Map<string, Set<string>>();

        for (const won of wonResult.data || []) {
          const companies = won.companies as unknown as { assigned_to_user_id: string; status: string };
          const userId = companies.assigned_to_user_id;
          if (!wonByUser.has(userId)) wonByUser.set(userId, new Set());
          wonByUser.get(userId)!.add(won.company_id);
        }

        for (const contact of contactedResult.data || []) {
          const companies = contact.companies as unknown as { assigned_to_user_id: string; status: string };
          const userId = companies.assigned_to_user_id;
          if (!contactedByUser.has(userId)) contactedByUser.set(userId, new Set());
          contactedByUser.get(userId)!.add(contact.company_id);
        }

        for (const userId of userIds) {
          const wonCount = wonByUser.get(userId)?.size || 0;
          const contactedCount = contactedByUser.get(userId)?.size || 0;
          const winRate = contactedCount > 0 ? (wonCount / contactedCount) * 100 : 0;

          if (!batchResults.has(userId)) batchResults.set(userId, new Map());
          batchResults.get(userId)!.set(kpiType, { percentage: Math.min(winRate, 100), currentValue: winRate });
        }
      }
    }

    console.timeEnd('⚡ Batch KPI Calculation');

    // Build leaderboard data from batch results
    for (const [userId, userData] of userKPIsMap) {
      const kpiProgress: Partial<Record<KPIType, KPIProgress>> = {};
      const percentages: number[] = [];

      // Fetch user's off days
      const userOffDays = await getUserOffDays(userId);

      for (const kpi of userData.kpis) {
        const kpiPeriodType = periodType || kpi.period_type;
        const { start, end } = getPeriodBoundaries(kpiPeriodType, timezone);

        // Get from batch results
        const batchResult = batchResults.get(userId)?.get(kpi.kpi_type);
        const percentage = batchResult?.percentage || 0;
        const currentValue = batchResult?.currentValue || 0;

        const daysRemaining = getDaysRemaining(end, timezone);
        const periodStats = calculatePeriodDays(start, end, userOffDays);
        const workingDaysRemaining = getWorkingDaysRemaining(end, timezone, userOffDays);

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

        kpiProgress[kpi.kpi_type] = {
          kpi_type: kpi.kpi_type,
          target_value: kpi.target_value,
          current_value: currentValue,
          percentage,
          period_type: kpiPeriodType,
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
        percentages.push(percentage);
      }

      const overall_score = percentages.length > 0
        ? percentages.reduce((sum, p) => sum + p, 0) / percentages.length
        : 0;

      leaderboardData.push({
        user_id: userId,
        user_name: userData.user_name,
        user_email: userData.user_email,
        kpis: kpiProgress,
        overall_score,
        rank: 0, // Will be set after sorting
        trend: 'stable', // TODO: Implement trend calculation
        badges: [], // TODO: Implement badge logic
      });
    }

    // Sort by overall score and assign ranks
    leaderboardData.sort((a, b) => b.overall_score - a.overall_score);
    leaderboardData.forEach((user, index) => {
      user.rank = index + 1;
    });

    // Calculate team aggregates
    const teamAggregate: TeamAggregate = {
      total_target: 0,
      total_current: 0,
      average_percentage: 0,
      users_hitting_target: 0,
      total_users: leaderboardData.length,
      achievement_rate: 0,
    };

    if (leaderboardData.length > 0) {
      const allPercentages: number[] = [];
      leaderboardData.forEach(user => {
        Object.values(user.kpis).forEach((kpi: KPIProgress) => {
          teamAggregate.total_target += kpi.target_value;
          teamAggregate.total_current += kpi.current_value;
          allPercentages.push(kpi.percentage);
        });

        if (user.overall_score >= 100) {
          teamAggregate.users_hitting_target++;
        }
      });

      teamAggregate.average_percentage = allPercentages.length > 0
        ? allPercentages.reduce((sum, p) => sum + p, 0) / allPercentages.length
        : 0;

      teamAggregate.achievement_rate = leaderboardData.length > 0
        ? (teamAggregate.users_hitting_target / leaderboardData.length) * 100
        : 0;
    }

    return NextResponse.json({
      leaderboard: leaderboardData,
      team_aggregate: teamAggregate,
      period_type: periodType || 'all',
      timezone,
    });
  } catch (error) {
    console.error('Error in GET /api/leaderboard:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
