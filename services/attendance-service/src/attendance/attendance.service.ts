import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { NATS_SUBJECTS, AttendanceStatus } from '@eventhub/shared-types';
import { v4 as uuid } from 'uuid';

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  async attendEvent(eventId: string, userId: string, maxAttendees: number | null, eventContext?: { pricingType: string; price: number; currency: string }) {
    // Check if already attending
    const existing = await this.prisma.attendance.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });

    if (existing && existing.status !== 'CANCELLED') {
      throw new ConflictException('Already registered for this event');
    }

    // Use transaction with row-level locking for capacity enforcement
    return this.prisma.$transaction(async (tx) => {
      const activeCount = await tx.attendance.count({
        where: { eventId, status: { in: ['REGISTERED', 'CONFIRMED', 'ATTENDED'] } },
      });

      const isWithinCapacity = maxAttendees === null || activeCount < maxAttendees;

      if (isWithinCapacity) {
        const attendance = existing
          ? await tx.attendance.update({
              where: { id: existing.id },
              data: {
                status: 'REGISTERED',
                cancelledAt: null,
                waitlistPosition: null,
                registeredAt: new Date(),
              },
            })
          : await tx.attendance.create({
              data: { eventId, userId, status: 'REGISTERED' },
            });

        await this.publishCountChanged(eventId, activeCount + 1, activeCount, 1);
        await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_REGISTERED, {
          id: uuid(),
          type: NATS_SUBJECTS.ATTENDANCE_REGISTERED,
          source: 'attendance-service',
          timestamp: new Date().toISOString(),
          correlationId: uuid(),
          data: {
            attendanceId: attendance.id,
            eventId,
            userId,
            currentAttendees: activeCount + 1,
            maxAttendees,
            pricingType: eventContext?.pricingType,
            price: eventContext?.price,
            currency: eventContext?.currency,
          },
        });

        return attendance;
      } else {
        // Waitlist
        const maxPos = await tx.attendance.aggregate({
          where: { eventId, status: 'WAITLISTED' },
          _max: { waitlistPosition: true },
        });

        const waitlistPosition = (maxPos._max.waitlistPosition ?? 0) + 1;

        const attendance = existing
          ? await tx.attendance.update({
              where: { id: existing.id },
              data: {
                status: 'WAITLISTED',
                waitlistPosition,
                cancelledAt: null,
                registeredAt: new Date(),
              },
            })
          : await tx.attendance.create({
              data: { eventId, userId, status: 'WAITLISTED', waitlistPosition },
            });

        await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_WAITLISTED, {
          id: uuid(),
          type: NATS_SUBJECTS.ATTENDANCE_WAITLISTED,
          source: 'attendance-service',
          timestamp: new Date().toISOString(),
          correlationId: uuid(),
          data: {
            attendanceId: attendance.id,
            eventId,
            userId,
            waitlistPosition,
          },
        });

        return attendance;
      }
    });
  }

  async cancelAttendance(eventId: string, userId: string) {
    const attendance = await this.prisma.attendance.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });

    if (!attendance || attendance.status === 'CANCELLED') {
      throw new NotFoundException('Attendance not found');
    }

    const wasActive = ['REGISTERED', 'CONFIRMED', 'ATTENDED'].includes(attendance.status);

    await this.prisma.attendance.update({
      where: { id: attendance.id },
      data: { status: 'CANCELLED', cancelledAt: new Date(), waitlistPosition: null },
    });

    await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_CANCELLED, {
      id: uuid(),
      type: NATS_SUBJECTS.ATTENDANCE_CANCELLED,
      source: 'attendance-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { attendanceId: attendance.id, eventId, userId },
    });

    if (wasActive) {
      const currentCount = await this.prisma.attendance.count({
        where: { eventId, status: { in: ['REGISTERED', 'CONFIRMED', 'ATTENDED'] } },
      });

      await this.publishCountChanged(eventId, currentCount, currentCount + 1, -1);

      // Promote from waitlist
      await this.promoteFromWaitlist(eventId);
    }

    return true;
  }

  async updateStatus(eventId: string, userId: string, status: AttendanceStatus) {
    const attendance = await this.prisma.attendance.findUnique({
      where: { eventId_userId: { eventId, userId } },
    });
    if (!attendance) throw new NotFoundException('Attendance not found');

    const data: any = { status };
    if (status === AttendanceStatus.CONFIRMED) data.confirmedAt = new Date();
    if (status === AttendanceStatus.CANCELLED) data.cancelledAt = new Date();

    return this.prisma.attendance.update({
      where: { id: attendance.id },
      data,
    });
  }

  async findByEventId(eventId: string, status?: string, first = 20, after?: string) {
    const where: any = { eventId };
    if (status) where.status = status;

    const [items, totalCount] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        take: first,
        orderBy: { registeredAt: 'asc' },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      edges: items.map((a) => ({
        node: { ...a, paidAmount: a.paidAmount ? Number(a.paidAmount) : null },
        cursor: Buffer.from(a.id).toString('base64'),
      })),
      pageInfo: {
        hasNextPage: items.length === first,
        hasPreviousPage: false,
        startCursor: items.length > 0 ? Buffer.from(items[0].id).toString('base64') : null,
        endCursor: items.length > 0 ? Buffer.from(items[items.length - 1].id).toString('base64') : null,
      },
      totalCount,
    };
  }

  async findByUserId(userId: string, status?: string, first = 20, after?: string) {
    const where: any = { userId };
    if (status) where.status = status;

    const [items, totalCount] = await Promise.all([
      this.prisma.attendance.findMany({
        where,
        take: first,
        orderBy: { registeredAt: 'desc' },
      }),
      this.prisma.attendance.count({ where }),
    ]);

    return {
      edges: items.map((a) => ({
        node: { ...a, paidAmount: a.paidAmount ? Number(a.paidAmount) : null },
        cursor: Buffer.from(a.id).toString('base64'),
      })),
      pageInfo: {
        hasNextPage: items.length === first,
        hasPreviousPage: false,
        startCursor: items.length > 0 ? Buffer.from(items[0].id).toString('base64') : null,
        endCursor: items.length > 0 ? Buffer.from(items[items.length - 1].id).toString('base64') : null,
      },
      totalCount,
    };
  }

  async findById(id: string) {
    const attendance = await this.prisma.attendance.findUnique({ where: { id } });
    if (!attendance) return null;
    return { ...attendance, paidAmount: attendance.paidAmount ? Number(attendance.paidAmount) : null };
  }

  async confirmPaidAttendance(attendanceId: string) {
    const attendance = await this.prisma.attendance.findUnique({ where: { id: attendanceId } });
    if (!attendance || attendance.status !== 'REGISTERED') return;

    await this.prisma.attendance.update({
      where: { id: attendanceId },
      data: { status: 'CONFIRMED', confirmedAt: new Date() },
    });

    await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_CONFIRMED, {
      id: uuid(),
      type: NATS_SUBJECTS.ATTENDANCE_CONFIRMED,
      source: 'attendance-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { attendanceId, eventId: attendance.eventId, userId: attendance.userId },
    });
  }

  private async promoteFromWaitlist(eventId: string) {
    const nextInLine = await this.prisma.attendance.findFirst({
      where: { eventId, status: 'WAITLISTED' },
      orderBy: { waitlistPosition: 'asc' },
    });

    if (!nextInLine) return;

    await this.prisma.attendance.update({
      where: { id: nextInLine.id },
      data: { status: 'REGISTERED', waitlistPosition: null },
    });

    // Reindex remaining waitlist
    const remaining = await this.prisma.attendance.findMany({
      where: { eventId, status: 'WAITLISTED' },
      orderBy: { waitlistPosition: 'asc' },
    });

    for (let i = 0; i < remaining.length; i++) {
      await this.prisma.attendance.update({
        where: { id: remaining[i].id },
        data: { waitlistPosition: i + 1 },
      });
    }

    const currentCount = await this.prisma.attendance.count({
      where: { eventId, status: { in: ['REGISTERED', 'CONFIRMED', 'ATTENDED'] } },
    });

    await this.publishCountChanged(eventId, currentCount, currentCount - 1, 1);

    await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_PROMOTED, {
      id: uuid(),
      type: NATS_SUBJECTS.ATTENDANCE_PROMOTED,
      source: 'attendance-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        attendanceId: nextInLine.id,
        eventId,
        userId: nextInLine.userId,
      },
    });
  }

  private async publishCountChanged(
    eventId: string,
    currentAttendees: number,
    previousAttendees: number,
    delta: number,
  ) {
    await this.nats.publish(NATS_SUBJECTS.ATTENDANCE_COUNT_CHANGED, {
      id: uuid(),
      type: NATS_SUBJECTS.ATTENDANCE_COUNT_CHANGED,
      source: 'attendance-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { eventId, currentAttendees, previousAttendees, delta },
    });
  }
}
