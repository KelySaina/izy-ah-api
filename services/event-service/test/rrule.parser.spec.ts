import { generateOccurrences, parseRRule, RRule } from '../src/recurrence/rrule.parser';

describe('RRule Parser', () => {
  describe('parseRRule', () => {
    it('should return null for null input', () => {
      expect(parseRRule(null)).toBeNull();
    });

    it('should return null for non-object input', () => {
      expect(parseRRule('string')).toBeNull();
    });

    it('should parse valid rrule', () => {
      const input = { frequency: 'WEEKLY', interval: 1 };
      expect(parseRRule(input)).toEqual(input);
    });
  });

  describe('generateOccurrences', () => {
    const startDate = new Date('2026-05-01T09:00:00Z');

    it('should generate daily occurrences', () => {
      const rrule: RRule = { frequency: 'DAILY', interval: 1 };
      const from = new Date('2026-05-01');
      const to = new Date('2026-05-05T23:59:59Z');

      const occurrences = generateOccurrences(startDate, rrule, from, to);
      expect(occurrences.length).toBe(5);
      expect(occurrences[0].status).toBe('SCHEDULED');
    });

    it('should respect until date', () => {
      const rrule: RRule = { frequency: 'DAILY', interval: 1, until: '2026-05-03T23:59:59Z' };
      const from = new Date('2026-05-01');
      const to = new Date('2026-05-10');

      const occurrences = generateOccurrences(startDate, rrule, from, to);
      expect(occurrences.length).toBe(3);
    });

    it('should skip exceptions', () => {
      const rrule: RRule = {
        frequency: 'DAILY',
        interval: 1,
        exceptions: ['2026-05-03T00:00:00Z'],
      };
      const from = new Date('2026-05-01');
      const to = new Date('2026-05-05T23:59:59Z');

      const occurrences = generateOccurrences(startDate, rrule, from, to);
      expect(occurrences.length).toBe(4);
    });

    it('should generate weekly occurrences with byDay', () => {
      const rrule: RRule = {
        frequency: 'WEEKLY',
        interval: 1,
        byDay: ['MO', 'WE', 'FR'],
      };
      const from = new Date('2026-05-04'); // Monday
      const to = new Date('2026-05-10');   // Sunday

      const occurrences = generateOccurrences(new Date('2026-05-04T09:00:00Z'), rrule, from, to);
      expect(occurrences.length).toBeGreaterThanOrEqual(2);
    });

    it('should generate monthly occurrences', () => {
      const rrule: RRule = { frequency: 'MONTHLY', interval: 1 };
      const from = new Date('2026-05-01');
      const to = new Date('2026-08-01T23:59:59Z');

      const occurrences = generateOccurrences(startDate, rrule, from, to);
      expect(occurrences.length).toBe(4);
    });

    it('should respect count limit', () => {
      const rrule: RRule = { frequency: 'DAILY', interval: 1, count: 3 };
      const from = new Date('2026-05-01');
      const to = new Date('2026-12-31');

      const occurrences = generateOccurrences(startDate, rrule, from, to);
      expect(occurrences.length).toBe(3);
    });
  });
});
