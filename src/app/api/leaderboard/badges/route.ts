import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import type { KPIType, KPIPeriodType } from '@/types';

// Helper to get period boundaries (same as leaderboard)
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

  let start: Date;
  let end: Date;

  switch (periodType) {
    case 'daily':
      start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0));
      end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59));
      break;
    case 'weekly':
      const dayOfWeek = new Date(year, month - 1, day).getDay();
      const startOfWeekDate = new Date(year, month - 1, day - dayOfWeek);
      start = new Date(Date.UTC(startOfWeekDate.getFullYear(), startOfWeekDate.getMonth(), startOfWeekDate.getDate(), 0, 0, 0));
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
  }

  return { start, end };
}

// Direct KPI calculation (same as leaderboard)
async function calculateUserKPI(
  supabase: ReturnType<typeof createServerClient>,
  userId: string,
  kpiType: KPIType,
  targetValue: number,
  periodType: KPIPeriodType,
  timezone: string
): Promise<number> {
  const { start, end } = getPeriodBoundaries(periodType, timezone);
  let currentValue = 0;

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
  return Math.min(percentage, 999);
}

// NEW: Batch calculate all users' KPIs in fewer queries
async function batchCalculateUserKPIs(
  supabase: ReturnType<typeof createServerClient>,
  userKpis: Array<{ user_id: string; kpi_type: KPIType; target_value: number; period_type: KPIPeriodType; user?: { full_name: string } }>,
  timezone: string
): Promise<Map<string, Map<KPIType, number>>> {
  const results = new Map<string, Map<KPIType, number>>();

  // Group KPIs by type for batch processing
  const kpisByType = new Map<KPIType, Array<{ user_id: string; target_value: number; period_type: KPIPeriodType }>>();
  for (const kpi of userKpis) {
    if (!kpisByType.has(kpi.kpi_type)) {
      kpisByType.set(kpi.kpi_type, []);
    }
    kpisByType.get(kpi.kpi_type)!.push({
      user_id: kpi.user_id,
      target_value: kpi.target_value,
      period_type: kpi.period_type
    });
  }

  // Process each KPI type in batch
  for (const [kpiType, kpis] of kpisByType.entries()) {
    const userIds = kpis.map(k => k.user_id);
    const kpiMap = new Map(kpis.map(k => [k.user_id, k]));

    // Get period boundaries (use first user's period type - assuming same period for all users of same KPI type)
    const { start, end } = getPeriodBoundaries(kpis[0].period_type, timezone);

    switch (kpiType) {
      case 'sales_target': {
        // Batch query for sales targets
        const { data: wonDeals } = await supabase
          .from('status_history')
          .select('company_id, deal_value, created_at')
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .not('deal_value', 'is', null);

        // Get company assignments
        const companyIds = [...new Set(wonDeals?.map(d => d.company_id) || [])];
        if (companyIds.length > 0) {
          const { data: companies } = await supabase
            .from('companies')
            .select('id, assigned_to_user_id, status')
            .in('id', companyIds)
            .in('assigned_to_user_id', userIds)
            .eq('status', 'won');

          const companyMap = new Map(companies?.map(c => [c.id, c.assigned_to_user_id]) || []);

          // Aggregate by user
          const userTotals = new Map<string, Map<string, number>>();
          for (const deal of wonDeals || []) {
            const userId = companyMap.get(deal.company_id);
            if (userId) {
              if (!userTotals.has(userId)) {
                userTotals.set(userId, new Map());
              }
              if (!userTotals.get(userId)!.has(deal.company_id)) {
                userTotals.get(userId)!.set(deal.company_id, deal.deal_value);
              }
            }
          }

          for (const userId of userIds) {
            const kpiData = kpiMap.get(userId)!;
            const total = Array.from(userTotals.get(userId)?.values() || []).reduce((sum, val) => sum + val, 0);
            const percentage = kpiData.target_value > 0 ? (total / kpiData.target_value) * 100 : 0;

            if (!results.has(userId)) results.set(userId, new Map());
            results.get(userId)!.set(kpiType, Math.min(percentage, 999));
          }
        }
        break;
      }

      case 'contact_target': {
        // Batch query for contact targets
        const { data: contacts } = await supabase
          .from('status_history')
          .select('company_id, created_at')
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString());

        const companyIds = [...new Set(contacts?.map(c => c.company_id) || [])];
        if (companyIds.length > 0) {
          const { data: companies } = await supabase
            .from('companies')
            .select('id, assigned_to_user_id, status')
            .in('id', companyIds)
            .in('assigned_to_user_id', userIds)
            .not('status', 'eq', 'new');

          const companyMap = new Map(companies?.map(c => [c.id, c.assigned_to_user_id]) || []);

          const userCounts = new Map<string, Set<string>>();
          for (const contact of contacts || []) {
            const userId = companyMap.get(contact.company_id);
            if (userId) {
              if (!userCounts.has(userId)) {
                userCounts.set(userId, new Set());
              }
              userCounts.get(userId)!.add(contact.company_id);
            }
          }

          for (const userId of userIds) {
            const kpiData = kpiMap.get(userId)!;
            const count = userCounts.get(userId)?.size || 0;
            const percentage = kpiData.target_value > 0 ? (count / kpiData.target_value) * 100 : 0;

            if (!results.has(userId)) results.set(userId, new Map());
            results.get(userId)!.set(kpiType, Math.min(percentage, 999));
          }
        }
        break;
      }

      case 'meeting_target': {
        // Batch query for meeting targets
        const { data: meetings } = await supabase
          .from('meetings')
          .select('id, created_by, scheduled_time')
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

          if (!results.has(userId)) results.set(userId, new Map());
          results.get(userId)!.set(kpiType, Math.min(percentage, 999));
        }
        break;
      }

      case 'proposal_target': {
        // Batch query for proposal targets
        const { data: proposals } = await supabase
          .from('status_history')
          .select('company_id, proposal_value, created_at')
          .eq('new_status', 'proposal')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString())
          .not('proposal_value', 'is', null);

        const companyIds = [...new Set(proposals?.map(p => p.company_id) || [])];
        if (companyIds.length > 0) {
          const { data: companies } = await supabase
            .from('companies')
            .select('id, assigned_to_user_id, status')
            .in('id', companyIds)
            .in('assigned_to_user_id', userIds)
            .in('status', ['proposal', 'won', 'lost']);

          const companyMap = new Map(companies?.map(c => [c.id, c.assigned_to_user_id]) || []);

          const userTotals = new Map<string, Map<string, number>>();
          for (const proposal of proposals || []) {
            const userId = companyMap.get(proposal.company_id);
            if (userId) {
              if (!userTotals.has(userId)) {
                userTotals.set(userId, new Map());
              }
              if (!userTotals.get(userId)!.has(proposal.company_id)) {
                userTotals.get(userId)!.set(proposal.company_id, proposal.proposal_value);
              }
            }
          }

          for (const userId of userIds) {
            const kpiData = kpiMap.get(userId)!;
            const total = Array.from(userTotals.get(userId)?.values() || []).reduce((sum, val) => sum + val, 0);
            const percentage = kpiData.target_value > 0 ? (total / kpiData.target_value) * 100 : 0;

            if (!results.has(userId)) results.set(userId, new Map());
            results.get(userId)!.set(kpiType, Math.min(percentage, 999));
          }
        }
        break;
      }

      case 'win_rate': {
        // Batch query for win rate
        const { data: wonCompanies } = await supabase
          .from('status_history')
          .select('company_id, created_at')
          .eq('new_status', 'won')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString());

        const { data: contactedCompanies } = await supabase
          .from('status_history')
          .select('company_id, created_at')
          .eq('new_status', 'contacted')
          .gte('created_at', start.toISOString())
          .lte('created_at', end.toISOString());

        const wonCompanyIds = [...new Set(wonCompanies?.map(w => w.company_id) || [])];
        const contactedCompanyIds = [...new Set(contactedCompanies?.map(c => c.company_id) || [])];

        const { data: wonAssignments } = await supabase
          .from('companies')
          .select('id, assigned_to_user_id')
          .in('id', wonCompanyIds)
          .in('assigned_to_user_id', userIds)
          .eq('status', 'won');

        const { data: contactedAssignments } = await supabase
          .from('companies')
          .select('id, assigned_to_user_id')
          .in('id', contactedCompanyIds)
          .in('assigned_to_user_id', userIds)
          .not('status', 'eq', 'new');

        const wonByUser = new Map<string, Set<string>>();
        const contactedByUser = new Map<string, Set<string>>();

        for (const company of wonAssignments || []) {
          if (!wonByUser.has(company.assigned_to_user_id)) {
            wonByUser.set(company.assigned_to_user_id, new Set());
          }
          wonByUser.get(company.assigned_to_user_id)!.add(company.id);
        }

        for (const company of contactedAssignments || []) {
          if (!contactedByUser.has(company.assigned_to_user_id)) {
            contactedByUser.set(company.assigned_to_user_id, new Set());
          }
          contactedByUser.get(company.assigned_to_user_id)!.add(company.id);
        }

        for (const userId of userIds) {
          const wonCount = wonByUser.get(userId)?.size || 0;
          const contactedCount = contactedByUser.get(userId)?.size || 0;
          const winRate = contactedCount > 0 ? (wonCount / contactedCount) * 100 : 0;

          if (!results.has(userId)) results.set(userId, new Map());
          results.get(userId)!.set(kpiType, Math.min(winRate, 999));
        }
        break;
      }
    }
  }

  // Fill in zeros for users without data
  for (const kpi of userKpis) {
    if (!results.has(kpi.user_id)) {
      results.set(kpi.user_id, new Map());
    }
    if (!results.get(kpi.user_id)!.has(kpi.kpi_type)) {
      results.get(kpi.user_id)!.set(kpi.kpi_type, 0);
    }
  }

  return results;
}

interface Badge {
  type: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  earnedAt: string;
}

interface BadgeAward {
  user_id: string;
  badge_type: string;
  badge_name: string;
  badge_icon: string;
  badge_color: string;
  badge_description: string;
  kpi_type: string | null;
  earned_at: string;
}

// Helper function to store new badge award in database
async function awardBadge(
  supabase: ReturnType<typeof createServerClient>,
  userId: string,
  badge: Badge,
  kpiType: string | null,
  achievementValue: number,
  periodType: string | null
) {
  const { error } = await supabase
    .from('badge_awards')
    .insert({
      user_id: userId,
      badge_type: badge.type,
      badge_name: badge.name,
      badge_icon: badge.icon,
      badge_color: badge.color,
      badge_description: badge.description,
      kpi_type: kpiType,
      achievement_value: achievementValue,
      period_type: periodType,
      earned_at: new Date().toISOString(),
      metadata: {
        awarded_by_system: true,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
      }
    })
    .select()
    .single();

  if (error && error.code !== '23505') { // Ignore duplicate key errors
    console.error('Error storing badge award:', error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();
    const timezone = request.nextUrl.searchParams.get('timezone') || 'UTC';

    console.log(`🏅 [OPTIMIZED] Starting badge calculation in timezone: ${timezone}`);

    // First, fetch ALL existing badge awards from database (permanent history)
    const { data: existingBadges, error: badgesError } = await supabase
      .from('badge_awards')
      .select('*')
      .order('earned_at', { ascending: false });

    if (badgesError && badgesError.code !== '42P01') {
      console.error('Error fetching existing badges:', badgesError);
    }

    // Group existing badges by user
    const existingBadgesByUser: Record<string, Set<string>> = {};
    const badgeHistory: Record<string, Badge[]> = {};

    existingBadges?.forEach((award: BadgeAward) => {
      const userId = award.user_id;
      const badgeKey = award.kpi_type ? `${award.badge_type}_${award.kpi_type}` : award.badge_type;

      if (!existingBadgesByUser[userId]) {
        existingBadgesByUser[userId] = new Set();
      }
      existingBadgesByUser[userId].add(badgeKey);

      if (!badgeHistory[userId]) {
        badgeHistory[userId] = [];
      }
      badgeHistory[userId].push({
        type: award.badge_type,
        name: award.badge_name,
        icon: award.badge_icon,
        color: award.badge_color,
        description: award.badge_description,
        earnedAt: award.earned_at
      });
    });

    // Get all users with their KPIs
    const { data: userKpis, error: kpisError } = await supabase
      .from('user_kpis')
      .select(`
        *,
        user:users!user_kpis_user_id_fkey (
          id,
          full_name,
          email
        )
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });

    if (kpisError) {
      console.error('Error fetching user KPIs:', kpisError);
      return NextResponse.json({ error: kpisError.message }, { status: 500 });
    }

    // Track NEW badges to award
    const newlyEarnedBadges: Array<{
      userId: string;
      badge: Badge;
      kpiType: string | null;
      achievementValue: number;
      periodType: string | null;
    }> = [];

    const userAchievements: Record<string, { rates: number[]; userName: string }> = {};

    console.log(`🏅 Processing ${userKpis?.length || 0} KPIs for badge calculation in timezone: ${timezone}`);
    console.log(`🏅 Found ${existingBadges?.length || 0} existing badge awards in history`);

    // BATCH CALCULATE all KPIs at once instead of loop
    console.time('🏅 Batch KPI Calculation');
    const batchResults = await batchCalculateUserKPIs(supabase, userKpis || [], timezone);
    console.timeEnd('🏅 Batch KPI Calculation');

    // Process results and award badges
    for (const kpi of userKpis || []) {
      const userId = kpi.user_id;
      const userName = kpi.user?.full_name || 'Unknown';

      if (!userAchievements[userId]) {
        userAchievements[userId] = { rates: [], userName };
      }

      // Get achievement rate from batch results
      const achievementRate = batchResults.get(userId)?.get(kpi.kpi_type) || 0;
      userAchievements[userId].rates.push(achievementRate);

      console.log(`🏅 ${userName} (${userId.substring(0, 8)}): ${kpi.kpi_type} (${kpi.period_type}) = ${achievementRate.toFixed(1)}% (target: ${kpi.target_value})`);

      // Helper to check if this specific badge has already been earned
      const hasEarned = (badgeType: string) => {
        const badgeKey = `${badgeType}_${kpi.kpi_type}`;
        return existingBadgesByUser[userId]?.has(badgeKey) || false;
      };

      // Award badges based on individual KPI achievement (only if NOT already earned)

      // Overachiever Badge - 150%+ achievement
      if (achievementRate >= 150 && !hasEarned('overachiever')) {
        const badge: Badge = {
          type: 'overachiever',
          name: 'Overachiever',
          icon: '🚀',
          color: 'purple',
          description: '150%+ of target',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Overachiever on ${kpi.kpi_type}!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: kpi.kpi_type, achievementValue: achievementRate, periodType: kpi.period_type });
      }

      // Champion Badge - 100-149% achievement
      else if (achievementRate >= 100 && achievementRate < 150 && !hasEarned('champion')) {
        const badge: Badge = {
          type: 'champion',
          name: 'Champion',
          icon: '🥇',
          color: 'gold',
          description: '100%+ achievement',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Champion on ${kpi.kpi_type}!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: kpi.kpi_type, achievementValue: achievementRate, periodType: kpi.period_type });
      }

      // Perfect Score Badge - 99.5% to 100.5% (hit target exactly)
      else if (achievementRate >= 99.5 && achievementRate <= 100.5 && !hasEarned('perfect')) {
        const badge: Badge = {
          type: 'perfect',
          name: 'Perfect Score',
          icon: '⚡',
          color: 'yellow',
          description: 'Hit target exactly',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Perfect Score on ${kpi.kpi_type}!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: kpi.kpi_type, achievementValue: achievementRate, periodType: kpi.period_type });
      }

      // Sharpshooter Badge - 90-99% achievement
      else if (achievementRate >= 90 && achievementRate < 99.5 && !hasEarned('sharpshooter')) {
        const badge: Badge = {
          type: 'sharpshooter',
          name: 'Sharpshooter',
          icon: '🎯',
          color: 'blue',
          description: 'So close to target!',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Sharpshooter on ${kpi.kpi_type}!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: kpi.kpi_type, achievementValue: achievementRate, periodType: kpi.period_type });
      }

      // Consistent Performer Badge - 80-89% achievement
      else if (achievementRate >= 80 && achievementRate < 90 && !hasEarned('consistent')) {
        const badge: Badge = {
          type: 'consistent',
          name: 'Consistent Performer',
          icon: '💎',
          color: 'green',
          description: 'Steady performance',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Consistent Performer on ${kpi.kpi_type}!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: kpi.kpi_type, achievementValue: achievementRate, periodType: kpi.period_type });
      }
    }

    // Second pass: Award aggregate badges based on overall performance
    for (const [userId, data] of Object.entries(userAchievements)) {
      const { rates, userName } = data;

      if (rates.length === 0) continue;

      const avgRate = rates.reduce((sum, r) => sum + r, 0) / rates.length;
      const highAchievers = rates.filter(r => r >= 100).length;
      const goodPerformers = rates.filter(r => r >= 80).length;

      // Helper to check if aggregate badge already earned
      const hasAggregateEarned = (badgeType: string) => {
        return existingBadgesByUser[userId]?.has(badgeType) || false;
      };

      // On Fire Badge - 3+ KPIs above 100%
      if (highAchievers >= 3 && !hasAggregateEarned('on_fire')) {
        const badge: Badge = {
          type: 'on_fire',
          name: 'On Fire',
          icon: '🔥',
          color: 'red',
          description: `${highAchievers} KPIs above 100%`,
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: On Fire (${highAchievers} KPIs above 100%)!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: null, achievementValue: avgRate, periodType: null });
      }

      // Rising Star Badge - Average 70-99% with 2+ KPIs (showing strong potential)
      if (avgRate >= 70 && avgRate < 100 && rates.length >= 2 && highAchievers === 0 && !hasAggregateEarned('rising_star')) {
        const badge: Badge = {
          type: 'rising_star',
          name: 'Rising Star',
          icon: '🌟',
          color: 'blue',
          description: 'Strong upward trajectory',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: Rising Star (avg: ${avgRate.toFixed(1)}%)!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: null, achievementValue: avgRate, periodType: null });
      }

      // All-Rounder Badge - 80%+ on all KPIs (minimum 3 KPIs)
      if (rates.length >= 3 && goodPerformers === rates.length && !hasAggregateEarned('all_rounder')) {
        const badge: Badge = {
          type: 'all_rounder',
          name: 'All-Rounder',
          icon: '⭐',
          color: 'green',
          description: 'Excellent across all KPIs',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${userName}: All-Rounder (80%+ on all ${rates.length} KPIs)!`);
        newlyEarnedBadges.push({ userId, badge, kpiType: null, achievementValue: avgRate, periodType: null });
      }
    }

    // Third pass: Award Team Leader badge to top performer (if they have 80%+ average)
    const usersByAverage = Object.entries(userAchievements)
      .map(([userId, data]) => ({
        userId,
        userName: data.userName,
        avgRate: data.rates.reduce((sum, r) => sum + r, 0) / data.rates.length
      }))
      .sort((a, b) => b.avgRate - a.avgRate);

    if (usersByAverage.length > 0 && usersByAverage[0].avgRate >= 80) {
      const topUserId = usersByAverage[0].userId;
      const topUserName = usersByAverage[0].userName;
      const hasTeamLeader = existingBadgesByUser[topUserId]?.has('team_leader') || false;

      if (!hasTeamLeader) {
        const badge: Badge = {
          type: 'team_leader',
          name: 'Team Leader',
          icon: '👑',
          color: 'gold',
          description: 'Top overall performer',
          earnedAt: new Date().toISOString()
        };
        console.log(`   🎉 NEW BADGE for ${topUserName}: Team Leader (top performer with ${usersByAverage[0].avgRate.toFixed(1)}%)!`);
        newlyEarnedBadges.push({ userId: topUserId, badge, kpiType: null, achievementValue: usersByAverage[0].avgRate, periodType: null });
      }
    }

    // Store all newly earned badges in database
    console.log(`🏅 Storing ${newlyEarnedBadges.length} new badge awards in database...`);
    for (const { userId, badge, kpiType, achievementValue, periodType } of newlyEarnedBadges) {
      await awardBadge(supabase, userId, badge, kpiType, achievementValue, periodType);
    }

    // Combine historical badges with newly earned badges
    const allBadges: Record<string, Badge[]> = { ...badgeHistory };
    for (const { userId, badge } of newlyEarnedBadges) {
      if (!allBadges[userId]) {
        allBadges[userId] = [];
      }
      allBadges[userId].push(badge);
    }

    // Remove duplicates
    for (const userId in allBadges) {
      const seen = new Set();
      allBadges[userId] = allBadges[userId].filter(badge => {
        const key = badge.type;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }

    const totalBadges = Object.values(allBadges).reduce((sum, badges) => sum + badges.length, 0);
    const usersWithBadges = Object.keys(allBadges).filter(userId => allBadges[userId].length > 0).length;

    console.log(`🏅 BADGE SUMMARY: ${totalBadges} total badges (${newlyEarnedBadges.length} newly earned) for ${usersWithBadges} users`);
    console.log(`🏅 Historical badges in database: ${existingBadges?.length || 0}`);

    return NextResponse.json({ badges: allBadges, newlyEarned: newlyEarnedBadges.length });
  } catch (error) {
    console.error('Error calculating badges:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
