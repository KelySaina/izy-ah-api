import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { parseRRule, generateOccurrences, Occurrence } from './rrule.parser';

@Injectable()
export class RecurrenceService {
  constructor(private readonly prisma: PrismaService) {}

  async expandOccurrences(eventId: string, from: Date, to: Date): Promise<Occurrence[]> {
    const event = await this.prisma.event.findFirst({
      where: { id: eventId, deletedAt: null },
    });

    if (!event || !event.recurrence) return [];

    const rrule = parseRRule(event.recurrence);
    if (!rrule) return [];

    return generateOccurrences(event.startDate, rrule, from, to);
  }
}
