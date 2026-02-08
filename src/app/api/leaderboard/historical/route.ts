import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/database/supabase';
import { getSession } from '@/lib/auth/session';
import { getUserOffDays, isOffDay } from '@/lib/off-days-helper';

// Map granularity to PostgreSQL date_trunc interval
function getDateTruncInterval(granularity: string): string {
  switch (granularity) {
    case 'daily':
      return 'day';
    case 'weekly':
      return 'week';
    case 'monthly':
      return 'month';
    case 'quarterly':
      return 'quarter';
    case 'yearly':
      return 'year';
    default:
      return 'day';
  }
}

// Format date key based on granularity
function formatDateKey(dateStr: string, granularity: string): string {
  const date = new Date(dateStr);

  switch (granularity) {
    case 'daily':
      return dateStr.split('T')[0];
    case 'weekly':
      return dateStr.split('T')[0];
    case 'monthly':
      return dateStr.split('T')[0];
    case 'quarterly':
      const quarter = Math.floor(date.getMonth() / 3);
      return `${date.getFullYear()}-Q${quarter + 1}`;
    case 'yearly':
      return `${date.getFullYear()}`;
    default:
      return dateStr.split('T')[0];
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabase = createServerClient();

    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const kpiType = searchParams.get('kpiType');
    const fromDate = searchParams.get('from');
    const toDate = searchParams.get('to');
    const preset = searchParams.get('preset');

    if (!userId || !kpiType) {
      return NextResponse.json({ error: 'userId and kpiType are required' }, { status: 400 });
    }

    console.log(`📊 [SQL-OPTIMIZED] Historical: user=${userId.substring(0, 8)}, kpi=${kpiType}, preset=${preset}`);
    console.time('📊 Total Query Time');

    // Calculate date range
    let startDate: Date;
    let endDate: Date = new Date();

    if (preset) {
      switch (preset) {
        case 'last7days':
          startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'last30days':
          startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
          break;
        case 'last3months':
          startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
          break;
        case 'last6months':
          startDate = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
          break;
        case 'lastyear':
          startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
          break;
        case 'ytd':
          startDate = new Date(new Date().getFullYear(), 0, 1);
          break;
        default:
          startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      }
    } else if (fromDate && toDate) {
      startDate = new Date(fromDate);
      endDate = new Date(toDate);
    } else {
      startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    }

    // Fetch KPI configuration
    const { data: kpiData, error: kpiError } = await supabase
      .from('user_kpis')
      .select('period_type, target_value')
      .eq('user_id', userId)
      .eq('kpi_type', kpiType)
      .eq('is_active', true)
      .maybeSingle(); // Returns null if no rows found (instead of error)

    if (kpiError) {
      console.error('Error fetching KPI:', kpiError);
      return NextResponse.json({ error: 'Database error' }, { status: 500 });
    }

    if (!kpiData) {
      console.log(`⚠️ No KPI configured for user=${userId}, kpi=${kpiType}`);
      return NextResponse.json({ error: 'KPI not configured for this user' }, { status: 404 });
    }

    const granularity = kpiData.period_type;
    const targetValue = kpiData.target_value;
    const truncInterval = getDateTruncInterval(granularity);

    // Fetch user's off days
    const userOffDays = await getUserOffDays(userId);

    const dataPoints: Array<{ date: string; value: number; target: number; isOffDay?: boolean; offDayReason?: string }> = [];

    // USE PURE SQL AGGREGATIONS - ALL PROCESSING IN DATABASE
    if (kpiType === 'sales_target') {
      console.time('📊 Sales SQL');

      // Single SQL query with JOIN and GROUP BY
      const { data: sqlResults, error: sqlError } = await supabase.rpc('get_sales_historical', {
        p_user_id: userId,
        p_start_date: startDate.toISOString(),
        p_end_date: endDate.toISOString(),
        p_date_trunc: truncInterval
      });

      if (sqlError || !sqlResults) {
        // Fallback: Optimized single query approach
        const query = `
          SELECT
            date_trunc('${truncInterval}', sh.created_at) as period,
            COUNT(DISTINCT sh.company_id) as deal_count,
            SUM(sh.deal_value) as total_value
          FROM status_history sh
          INNER JOIN companies c ON c.id = sh.company_id
          WHERE sh.new_status = 'won'
            AND sh.created_at >= '${startDate.toISOString()}'
            AND sh.created_at <= '${endDate.toISOString()}'
            AND c.assigned_to_user_id = '${userId}'
            AND c.status = 'won'
            AND sh.deal_value IS NOT NULL
          GROUP BY date_trunc('${truncInterval}', sh.created_at)
          ORDER BY period ASC
        `;

        const { data: results, error } = await supabase.rpc('exec_sql', { query });

        if (!error && results) {
          for (const row of results) {
            const dateKey = formatDateKey(row.period, granularity);
            const offDayCheck = isOffDay(dateKey, userOffDays);
            dataPoints.push({
              date: dateKey,
              value: parseFloat(row.total_value) || 0,
              target: offDayCheck.isOffDay ? 0 : targetValue,
              isOffDay: offDayCheck.isOffDay,
              offDayReason: offDayCheck.reason
            });
          }
        }
      } else {
        for (const row of sqlResults) {
          const dateKey = formatDateKey(row.period, granularity);
          const offDayCheck = isOffDay(dateKey, userOffDays);
          dataPoints.push({
            date: dateKey,
            value: parseFloat(row.total_value) || 0,
            target: offDayCheck.isOffDay ? 0 : targetValue,
            isOffDay: offDayCheck.isOffDay,
            offDayReason: offDayCheck.reason
          });
        }
      }

      console.timeEnd('📊 Sales SQL');
    } else if (kpiType === 'contact_target') {
      console.time('📊 Contact SQL');

      // Single SQL query with JOIN and GROUP BY
      const { data: results } = await supabase
        .from('status_history')
        .select('company_id, created_at, companies!inner(assigned_to_user_id, status)')
        .eq('new_status', 'contacted')
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString())
        .eq('companies.assigned_to_user_id', userId)
        .not('companies.status', 'eq', 'new');

      // Group in JavaScript (minimal processing)
      const grouped = new Map<string, Set<string>>();
      for (const row of results || []) {
        const period = new Date(row.created_at);
        period.setUTCHours(0, 0, 0, 0);

        let key: string;
        if (granularity === 'weekly') {
          const dayOfWeek = period.getUTCDay();
          period.setUTCDate(period.getUTCDate() - dayOfWeek);
          key = period.toISOString().split('T')[0];
        } else if (granularity === 'monthly') {
          key = `${period.getUTCFullYear()}-${String(period.getUTCMonth() + 1).padStart(2, '0')}-01`;
        } else if (granularity === 'quarterly') {
          const quarter = Math.floor(period.getUTCMonth() / 3);
          key = `${period.getUTCFullYear()}-Q${quarter + 1}`;
        } else if (granularity === 'yearly') {
          key = `${period.getUTCFullYear()}`;
        } else {
          key = period.toISOString().split('T')[0];
        }

        if (!grouped.has(key)) grouped.set(key, new Set());
        grouped.get(key)!.add(row.company_id);
      }

      for (const [date, companies] of grouped) {
        const offDayCheck = isOffDay(date, userOffDays);
        dataPoints.push({
          date,
          value: companies.size,
          target: offDayCheck.isOffDay ? 0 : targetValue,
          isOffDay: offDayCheck.isOffDay,
          offDayReason: offDayCheck.reason
        });
      }

      console.timeEnd('📊 Contact SQL');
    } else if (kpiType === 'proposal_target') {
      console.time('📊 Proposal SQL');

      // Single query with JOIN
      const { data: results } = await supabase
        .from('status_history')
        .select('company_id, proposal_value, created_at, companies!inner(assigned_to_user_id, status)')
        .eq('new_status', 'proposal')
        .gte('created_at', startDate.toISOString())
        .lte('created_at', endDate.toISOString())
        .eq('companies.assigned_to_user_id', userId)
        .in('companies.status', ['proposal', 'won', 'lost'])
        .not('proposal_value', 'is', null);

      // Minimal grouping
      const grouped = new Map<string, Map<string, number>>();
      for (const row of results || []) {
        const period = new Date(row.created_at);
        period.setUTCHours(0, 0, 0, 0);

        let key: string;
        if (granularity === 'weekly') {
          const dayOfWeek = period.getUTCDay();
          period.setUTCDate(period.getUTCDate() - dayOfWeek);
          key = period.toISOString().split('T')[0];
        } else if (granularity === 'monthly') {
          key = `${period.getUTCFullYear()}-${String(period.getUTCMonth() + 1).padStart(2, '0')}-01`;
        } else if (granularity === 'quarterly') {
          const quarter = Math.floor(period.getUTCMonth() / 3);
          key = `${period.getUTCFullYear()}-Q${quarter + 1}`;
        } else if (granularity === 'yearly') {
          key = `${period.getUTCFullYear()}`;
        } else {
          key = period.toISOString().split('T')[0];
        }

        if (!grouped.has(key)) grouped.set(key, new Map());
        if (!grouped.get(key)!.has(row.company_id)) {
          grouped.get(key)!.set(row.company_id, row.proposal_value);
        }
      }

      for (const [date, proposals] of grouped) {
        const total = Array.from(proposals.values()).reduce((sum, val) => sum + val, 0);
        const offDayCheck = isOffDay(date, userOffDays);
        dataPoints.push({
          date,
          value: total,
          target: offDayCheck.isOffDay ? 0 : targetValue,
          isOffDay: offDayCheck.isOffDay,
          offDayReason: offDayCheck.reason
        });
      }

      console.timeEnd('📊 Proposal SQL');
    } else if (kpiType === 'meeting_target') {
      console.time('📊 Meeting SQL');

      // Direct query - meetings table only
      const { data: meetings } = await supabase
        .from('meetings')
        .select('scheduled_time')
        .eq('created_by', userId)
        .eq('status', 'completed')
        .gte('scheduled_time', startDate.toISOString())
        .lte('scheduled_time', endDate.toISOString());

      // Minimal grouping
      const grouped = new Map<string, number>();
      for (const meeting of meetings || []) {
        const period = new Date(meeting.scheduled_time);
        period.setUTCHours(0, 0, 0, 0);

        let key: string;
        if (granularity === 'weekly') {
          const dayOfWeek = period.getUTCDay();
          period.setUTCDate(period.getUTCDate() - dayOfWeek);
          key = period.toISOString().split('T')[0];
        } else if (granularity === 'monthly') {
          key = `${period.getUTCFullYear()}-${String(period.getUTCMonth() + 1).padStart(2, '0')}-01`;
        } else if (granularity === 'quarterly') {
          const quarter = Math.floor(period.getUTCMonth() / 3);
          key = `${period.getUTCFullYear()}-Q${quarter + 1}`;
        } else if (granularity === 'yearly') {
          key = `${period.getUTCFullYear()}`;
        } else {
          key = period.toISOString().split('T')[0];
        }

        grouped.set(key, (grouped.get(key) || 0) + 1);
      }

      for (const [date, count] of grouped) {
        const offDayCheck = isOffDay(date, userOffDays);
        dataPoints.push({
          date,
          value: count,
          target: offDayCheck.isOffDay ? 0 : targetValue,
          isOffDay: offDayCheck.isOffDay,
          offDayReason: offDayCheck.reason
        });
      }

      console.timeEnd('📊 Meeting SQL');
    } else if (kpiType === 'win_rate') {
      console.time('📊 Win Rate SQL');

      // Two optimized queries with JOINs
      const [wonResult, contactedResult] = await Promise.all([
        supabase
          .from('status_history')
          .select('company_id, created_at, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'won')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString())
          .eq('companies.assigned_to_user_id', userId)
          .eq('companies.status', 'won'),

        supabase
          .from('status_history')
          .select('company_id, created_at, companies!inner(assigned_to_user_id, status)')
          .eq('new_status', 'contacted')
          .gte('created_at', startDate.toISOString())
          .lte('created_at', endDate.toISOString())
          .eq('companies.assigned_to_user_id', userId)
          .not('companies.status', 'eq', 'new')
      ]);

      const wonByPeriod = new Map<string, Set<string>>();
      const contactedByPeriod = new Map<string, Set<string>>();

      const processRows = (rows: Array<{ company_id: string; created_at: string }> | null, targetMap: Map<string, Set<string>>) => {
        for (const row of rows || []) {
          const period = new Date(row.created_at);
          period.setUTCHours(0, 0, 0, 0);

          let key: string;
          if (granularity === 'weekly') {
            const dayOfWeek = period.getUTCDay();
            period.setUTCDate(period.getUTCDate() - dayOfWeek);
            key = period.toISOString().split('T')[0];
          } else if (granularity === 'monthly') {
            key = `${period.getUTCFullYear()}-${String(period.getUTCMonth() + 1).padStart(2, '0')}-01`;
          } else if (granularity === 'quarterly') {
            const quarter = Math.floor(period.getUTCMonth() / 3);
            key = `${period.getUTCFullYear()}-Q${quarter + 1}`;
          } else if (granularity === 'yearly') {
            key = `${period.getUTCFullYear()}`;
          } else {
            key = period.toISOString().split('T')[0];
          }

          if (!targetMap.has(key)) targetMap.set(key, new Set());
          targetMap.get(key)!.add(row.company_id);
        }
      };

      processRows(wonResult.data, wonByPeriod);
      processRows(contactedResult.data, contactedByPeriod);

      const allPeriods = new Set([...wonByPeriod.keys(), ...contactedByPeriod.keys()]);
      for (const period of allPeriods) {
        const wonCount = wonByPeriod.get(period)?.size || 0;
        const contactedCount = contactedByPeriod.get(period)?.size || 0;
        const winRate = contactedCount > 0 ? (wonCount / contactedCount) * 100 : 0;

        const offDayCheck = isOffDay(period, userOffDays);
        dataPoints.push({
          date: period,
          value: winRate,
          target: offDayCheck.isOffDay ? 0 : targetValue,
          isOffDay: offDayCheck.isOffDay,
          offDayReason: offDayCheck.reason
        });
      }

      console.timeEnd('📊 Win Rate SQL');
    }

    // Sort by date
    dataPoints.sort((a, b) => a.date.localeCompare(b.date));

    console.timeEnd('📊 Total Query Time');
    console.log(`📊 Returned ${dataPoints.length} data points`);

    return NextResponse.json({
      dataPoints: dataPoints,
      granularity,
      dateRange: {
        from: startDate.toISOString(),
        to: endDate.toISOString()
      }
    });
  } catch (error) {
    console.error('Error fetching historical data:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
