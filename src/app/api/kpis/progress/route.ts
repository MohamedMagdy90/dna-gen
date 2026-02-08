import { NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import type { KPIProgress, KPIPeriodType, UserOffDay } from '@/types';
import { getUserOffDays, isOffDay } from '@/lib/off-days-helper';

// Helper function to get period boundaries in user's timezone
function getPeriodBoundaries(periodType: KPIPeriodType, timezone: string): { start: Date; end: Date } {
  const now = new Date();

  // Get the current date/time in the user's timezone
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

  // Helper to create a Date in UTC from a date/time in the target timezone
  // This works for ANY timezone without hardcoding
  const createDateInTimezone = (y: number, m: number, d: number, h: number = 0, min: number = 0, s: number = 0): Date => {
    // Start with an initial UTC guess
    const utcGuess = new Date(Date.UTC(y, m - 1, d, h, min, s));

    // Format this UTC time in the target timezone to see what it looks like there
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

    // Calculate the difference between what we want and what we got
    const targetTime = new Date(y, m - 1, d, h, min, s).getTime();
    const actualTime = new Date(tzYear, tzMonth - 1, tzDay, tzHour, tzMin, tzSec).getTime();
    const offsetMs = actualTime - targetTime;

    // Adjust our guess by the offset to get the correct UTC time
    // If timezone shows 3 hours ahead, we subtract 3 hours from UTC to get the desired local time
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

  console.log('🕐 Period Boundaries:', {
    periodType,
    timezone,
    currentDate: { year, month, day },
    start: start.toISOString(),
    end: end.toISOString(),
  });

  return { start, end };
}

// Helper function to calculate days remaining
function getDaysRemaining(endDate: Date, timezone: string): number {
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

// GET - Calculate KPI progress for current user
export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get timezone from query params, default to UTC
    const { searchParams } = new URL(request.url);
    const timezone = searchParams.get('timezone') || 'UTC';

    const supabase = createServerClient();

    // Fetch user's active KPIs
    const { data: kpis, error: kpisError } = await supabase
      .from('user_kpis')
      .select('*')
      .eq('user_id', session.userId)
      .eq('is_active', true);

    if (kpisError) {
      console.error('Error fetching KPIs:', kpisError);
      return NextResponse.json({ error: 'Failed to fetch KPIs' }, { status: 500 });
    }

    if (!kpis || kpis.length === 0) {
      return NextResponse.json([]);
    }

    // Fetch user's off days
    const userOffDays = await getUserOffDays(session.userId);

    // Get today's date in user's timezone to check if today is an off day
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

    // Calculate progress for each KPI
    const progressPromises = kpis.map(async (kpi) => {
      const { start, end } = getPeriodBoundaries(kpi.period_type as KPIPeriodType, timezone);
      let currentValue = 0;

      console.log('📊 Calculating KPI:', {
        kpiType: kpi.kpi_type,
        periodType: kpi.period_type,
        timezone,
        periodStart: start.toISOString(),
        periodEnd: end.toISOString(),
        userId: session.userId,
      });

      // Calculate based on KPI type
      switch (kpi.kpi_type) {
        case 'sales_target': {
          // CORRECTED: Only count leads that reached "won" in period AND are CURRENTLY still "won"

          // Step 1: Get all companies assigned to this user that are CURRENTLY "won"
          const { data: currentlyWonCompanies } = await supabase
            .from('companies')
            .select('id')
            .eq('assigned_to_user_id', session.userId)
            .eq('status', 'won');

          const currentlyWonIds = currentlyWonCompanies?.map(c => c.id) || [];

          console.log('🔍 DEBUG Sales Target - Currently Won Companies:', {
            count: currentlyWonIds.length,
            ids: currentlyWonIds,
          });

          if (currentlyWonIds.length === 0) {
            currentValue = 0;
            break;
          }

          // Step 2: Find when these companies first reached "won" in this period
          // We need to sum deal_value from status_history where:
          // - company_id is in currentlyWonIds
          // - new_status = 'won'
          // - created_at is within the period
          const { data: wonDealsInPeriod } = await supabase
            .from('status_history')
            .select('company_id, deal_value, created_at')
            .in('company_id', currentlyWonIds)
            .eq('new_status', 'won')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString())
            .not('deal_value', 'is', null)
            .order('created_at', { ascending: true });

          console.log('🔍 DEBUG Sales Target - Won in Period:', {
            deals: wonDealsInPeriod,
          });

          // Take only the FIRST "won" status change per company in this period
          const uniqueWonDeals = new Map();
          wonDealsInPeriod?.forEach(deal => {
            if (!uniqueWonDeals.has(deal.company_id)) {
              uniqueWonDeals.set(deal.company_id, deal.deal_value);
            }
          });

          currentValue = Array.from(uniqueWonDeals.values()).reduce((sum, value) => sum + (value || 0), 0);

          console.log('🔍 DEBUG Sales Target Final:', {
            uniqueDeals: uniqueWonDeals.size,
            totalValue: currentValue,
          });
          break;
        }

        case 'contact_target': {
          // CORRECTED: Only count leads that reached "contacted" in period AND current status is NOT "new"

          console.log('🔍 DEBUG Contact Target:', {
            userId: session.userId,
            periodStart: start.toISOString(),
            periodEnd: end.toISOString(),
          });

          // Step 1: Get all companies assigned to this user where current status is NOT "new"
          const { data: validStatusCompanies } = await supabase
            .from('companies')
            .select('id, status')
            .eq('assigned_to_user_id', session.userId)
            .not('status', 'eq', 'new');

          const validCompanyIds = validStatusCompanies?.map(c => c.id) || [];

          console.log('🔍 DEBUG Contact Target - Companies NOT in new status:', {
            count: validCompanyIds.length,
            companies: validStatusCompanies,
          });

          if (validCompanyIds.length === 0) {
            currentValue = 0;
            break;
          }

          // Step 2: Find which of these companies first reached "contacted" in this period
          const { data: contactedInPeriod } = await supabase
            .from('status_history')
            .select('company_id, created_at')
            .in('company_id', validCompanyIds)
            .eq('new_status', 'contacted')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString())
            .order('created_at', { ascending: true });

          console.log('🔍 DEBUG Contact Target - Contacted in Period:', {
            changes: contactedInPeriod,
          });

          // Count unique companies (only count first "contacted" status change per company)
          const uniqueContactedCompanies = new Set(contactedInPeriod?.map(c => c.company_id) || []);
          currentValue = uniqueContactedCompanies.size;

          console.log('🔍 DEBUG Contact Target Final:', {
            uniqueCompanies: currentValue,
          });
          break;
        }

        case 'meeting_target': {
          // CORRECTED: Only count meetings that are CURRENTLY 'completed' AND were completed in the period

          // Step 1: Get all meetings created by this user that are CURRENTLY 'completed'
          const { data: currentlyCompletedMeetings } = await supabase
            .from('meetings')
            .select('id, scheduled_time, updated_at')
            .eq('created_by', session.userId)
            .eq('status', 'completed');

          const completedMeetingIds = currentlyCompletedMeetings?.map(m => m.id) || [];

          console.log('🔍 DEBUG Meeting Target - Currently Completed:', {
            count: completedMeetingIds.length,
            meetings: currentlyCompletedMeetings,
          });

          if (completedMeetingIds.length === 0) {
            currentValue = 0;
            break;
          }

          // Step 2: Count how many of these were completed (updated to 'completed') within the period
          // We check if scheduled_time OR updated_at is in the period (in case meeting was marked complete later)
          const { data: completedInPeriod } = await supabase
            .from('meetings')
            .select('id')
            .in('id', completedMeetingIds)
            .or(`scheduled_time.gte.${start.toISOString()},updated_at.gte.${start.toISOString()}`)
            .or(`scheduled_time.lte.${end.toISOString()},updated_at.lte.${end.toISOString()}`);

          currentValue = completedInPeriod?.length || 0;

          console.log('🔍 DEBUG Meeting Target Final:', {
            completedInPeriod: currentValue,
          });
          break;
        }

        case 'proposal_target': {
          // Sum proposal values: Only count leads that reached "proposal" in period AND are CURRENTLY still "proposal", "won", or "lost"

          // Step 1: Get all companies assigned to this user that are CURRENTLY "proposal", "won", or "lost"
          const { data: currentlyValidCompanies } = await supabase
            .from('companies')
            .select('id')
            .eq('assigned_to_user_id', session.userId)
            .in('status', ['proposal', 'won', 'lost']);

          const currentlyValidIds = currentlyValidCompanies?.map(c => c.id) || [];

          console.log('🔍 DEBUG Proposal Target - Currently Valid Companies:', {
            count: currentlyValidIds.length,
            ids: currentlyValidIds,
          });

          if (currentlyValidIds.length === 0) {
            currentValue = 0;
            break;
          }

          // Step 2: Find when these companies first reached "proposal" in this period
          // We need to sum proposal_value from status_history where:
          // - company_id is in currentlyValidIds
          // - new_status = 'proposal'
          // - created_at is within the period
          const { data: proposalInPeriod } = await supabase
            .from('status_history')
            .select('company_id, proposal_value, created_at')
            .in('company_id', currentlyValidIds)
            .eq('new_status', 'proposal')
            .gte('created_at', start.toISOString())
            .lte('created_at', end.toISOString())
            .not('proposal_value', 'is', null)
            .order('created_at', { ascending: true });

          console.log('🔍 DEBUG Proposal Target - Proposals in Period:', {
            proposals: proposalInPeriod,
          });

          // Take only the FIRST "proposal" status change per company in this period
          const uniqueProposals = new Map();
          proposalInPeriod?.forEach(proposal => {
            if (!uniqueProposals.has(proposal.company_id)) {
              uniqueProposals.set(proposal.company_id, proposal.proposal_value);
            }
          });

          currentValue = Array.from(uniqueProposals.values()).reduce((sum, value) => sum + (value || 0), 0);

          console.log('🔍 DEBUG Proposal Target Final:', {
            uniqueProposals: uniqueProposals.size,
            totalValue: currentValue,
          });
          break;
        }

        case 'win_rate': {
          // CORRECTED: (currently won AND reached won in period) / (currently NOT new AND reached contacted in period) * 100

          // Step 1: Get companies currently "won" that reached "won" in period
          const { data: currentlyWonCompanies } = await supabase
            .from('companies')
            .select('id')
            .eq('assigned_to_user_id', session.userId)
            .eq('status', 'won');

          const currentlyWonIds = currentlyWonCompanies?.map(c => c.id) || [];

          let wonCount = 0;
          if (currentlyWonIds.length > 0) {
            const { data: wonInPeriod } = await supabase
              .from('status_history')
              .select('company_id')
              .in('company_id', currentlyWonIds)
              .eq('new_status', 'won')
              .gte('created_at', start.toISOString())
              .lte('created_at', end.toISOString());

            wonCount = new Set(wonInPeriod?.map(w => w.company_id) || []).size;
          }

          // Step 2: Get companies currently NOT "new" that reached "contacted" in period
          const { data: validStatusCompanies } = await supabase
            .from('companies')
            .select('id')
            .eq('assigned_to_user_id', session.userId)
            .not('status', 'eq', 'new');

          const validCompanyIds = validStatusCompanies?.map(c => c.id) || [];

          let contactedCount = 0;
          if (validCompanyIds.length > 0) {
            const { data: contactedInPeriod } = await supabase
              .from('status_history')
              .select('company_id')
              .in('company_id', validCompanyIds)
              .eq('new_status', 'contacted')
              .gte('created_at', start.toISOString())
              .lte('created_at', end.toISOString());

            contactedCount = new Set(contactedInPeriod?.map(c => c.company_id) || []).size;
          }

          console.log('🔍 DEBUG Win Rate:', {
            wonCount,
            contactedCount,
          });

          if (contactedCount > 0) {
            currentValue = (wonCount / contactedCount) * 100;
          } else {
            currentValue = 0;
          }
          break;
        }
      }

      const percentage = kpi.target_value > 0 ? (currentValue / kpi.target_value) * 100 : 0;
      const daysRemaining = getDaysRemaining(end, timezone);

      // Calculate period day statistics
      const periodStats = calculatePeriodDays(start, end, userOffDays);
      const workingDaysRemaining = getWorkingDaysRemaining(end, timezone, userOffDays);

      const progress: KPIProgress = {
        kpi_type: kpi.kpi_type,
        target_value: kpi.target_value,
        current_value: currentValue,
        percentage: Math.min(percentage, 100), // Cap at 100%
        period_type: kpi.period_type,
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

      return progress;
    });

    const allProgress = await Promise.all(progressPromises);

    return NextResponse.json(allProgress);
  } catch (error) {
    console.error('Error in GET /api/kpis/progress:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
