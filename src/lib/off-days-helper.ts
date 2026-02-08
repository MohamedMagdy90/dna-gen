import { createClient } from '@supabase/supabase-js';
import type { UserOffDay } from '@/types';

// Use service role client to fetch off days
const getSupabaseAdmin = () => {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  );
};

/**
 * Fetch all off days for a user
 */
export async function getUserOffDays(userId: string): Promise<UserOffDay[]> {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('user_off_days')
    .select('*')
    .eq('user_id', userId);

  if (error) {
    console.error('Error fetching user off days:', error);
    return [];
  }

  return data || [];
}

/**
 * Check if a specific date is an off day for a user
 * @param date - The date to check (YYYY-MM-DD format or Date object)
 * @param offDays - Array of user's off days
 * @returns Object with isOffDay flag and reason if applicable
 */
export function isOffDay(date: string | Date, offDays: UserOffDay[]): { isOffDay: boolean; reason?: string; type?: string } {
  const checkDate = typeof date === 'string' ? new Date(date) : date;
  const dayOfWeek = checkDate.getDay(); // 0 = Sunday, 6 = Saturday
  const dateStr = checkDate.toISOString().split('T')[0]; // YYYY-MM-DD

  // Check weekly recurring off days
  const weeklyOff = offDays.find(od => od.type === 'weekly_off' && od.day_of_week === dayOfWeek);
  if (weeklyOff) {
    return {
      isOffDay: true,
      reason: weeklyOff.reason || 'Weekly Off',
      type: 'weekly_off'
    };
  }

  // Check public holidays and custom off days (specific dates)
  const specificDateOff = offDays.find(od =>
    (od.type === 'public_holiday' || od.type === 'custom') &&
    od.specific_date === dateStr
  );

  if (specificDateOff) {
    return {
      isOffDay: true,
      reason: specificDateOff.reason || (specificDateOff.type === 'public_holiday' ? 'Public Holiday' : 'Off Day'),
      type: specificDateOff.type
    };
  }

  return { isOffDay: false };
}

/**
 * Get all off days in a date range
 * @param startDate - Start date of range
 * @param endDate - End date of range
 * @param offDays - Array of user's off days
 * @returns Array of dates that are off days with their reasons
 */
export function getOffDaysInRange(
  startDate: Date,
  endDate: Date,
  offDays: UserOffDay[]
): Array<{ date: string; reason: string; type: string }> {
  const offDaysInRange: Array<{ date: string; reason: string; type: string }> = [];
  const current = new Date(startDate);

  while (current <= endDate) {
    const check = isOffDay(current, offDays);
    if (check.isOffDay) {
      offDaysInRange.push({
        date: current.toISOString().split('T')[0],
        reason: check.reason || 'Off Day',
        type: check.type || 'unknown'
      });
    }
    current.setDate(current.getDate() + 1);
  }

  return offDaysInRange;
}

/**
 * Count working days in a date range (excluding off days)
 * @param startDate - Start date of range
 * @param endDate - End date of range
 * @param offDays - Array of user's off days
 * @returns Number of working days
 */
export function countWorkingDays(
  startDate: Date,
  endDate: Date,
  offDays: UserOffDay[]
): number {
  let workingDays = 0;
  const current = new Date(startDate);

  while (current <= endDate) {
    const check = isOffDay(current, offDays);
    if (!check.isOffDay) {
      workingDays++;
    }
    current.setDate(current.getDate() + 1);
  }

  return workingDays;
}
