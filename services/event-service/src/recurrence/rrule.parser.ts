/**
 * RRULE parser and occurrence generator for recurring events.
 * Supports: DAILY, WEEKLY, MONTHLY, YEARLY frequencies
 * with interval, byDay, until, count, and exceptions.
 */

export interface RRule {
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  interval?: number;
  byDay?: string[]; // 'MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'
  byMonthDay?: number[];
  byMonth?: number[];
  until?: string; // ISO date
  count?: number;
  exceptions?: string[]; // ISO dates to skip
}

export interface Occurrence {
  date: Date;
  status: string;
}

const DAY_MAP: Record<string, number> = {
  SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6,
};

export function parseRRule(json: unknown): RRule | null {
  if (!json || typeof json !== 'object') return null;
  return json as RRule;
}

export function generateOccurrences(
  startDate: Date,
  rrule: RRule,
  from: Date,
  to: Date,
  cancelledDates: Set<string> = new Set(),
): Occurrence[] {
  const occurrences: Occurrence[] = [];
  const interval = rrule.interval || 1;
  const until = rrule.until ? new Date(rrule.until) : null;
  const maxCount = rrule.count || 1000;
  const exceptions = new Set((rrule.exceptions || []).map((d) => new Date(d).toISOString().split('T')[0]));
  const byDays = rrule.byDay ? new Set(rrule.byDay.map((d) => DAY_MAP[d])) : null;

  const current = new Date(startDate);
  let count = 0;

  while (count < maxCount) {
    if (until && current > until) break;
    if (current > to) break;

    if (current >= from) {
      const dateStr = current.toISOString().split('T')[0];
      const isException = exceptions.has(dateStr);
      const dayMatch = !byDays || byDays.has(current.getDay());

      if (!isException && dayMatch) {
        occurrences.push({
          date: new Date(current),
          status: cancelledDates.has(dateStr) ? 'CANCELLED' : 'SCHEDULED',
        });
        count++;
      }
    }

    // Advance based on frequency
    switch (rrule.frequency) {
      case 'DAILY':
        current.setDate(current.getDate() + interval);
        break;
      case 'WEEKLY':
        if (byDays && byDays.size > 0) {
          // Advance day by day within the week, then jump by interval weeks
          let advanced = false;
          const startDay = current.getDay();
          for (let d = 1; d <= 7; d++) {
            const nextDay = (startDay + d) % 7;
            if (byDays.has(nextDay)) {
              current.setDate(current.getDate() + d);
              if (nextDay <= startDay) {
                current.setDate(current.getDate() + (interval - 1) * 7);
              }
              advanced = true;
              break;
            }
          }
          if (!advanced) {
            current.setDate(current.getDate() + interval * 7);
          }
        } else {
          current.setDate(current.getDate() + interval * 7);
        }
        break;
      case 'MONTHLY':
        current.setMonth(current.getMonth() + interval);
        break;
      case 'YEARLY':
        current.setFullYear(current.getFullYear() + interval);
        break;
    }

    // Safety: prevent infinite loops
    if (count > 10000) break;
  }

  return occurrences;
}
