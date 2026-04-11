import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { generateSlug, encodeCursor, decodeCursor } from '@eventhub/shared-utils';
import { EventStatus, EventSortField, SortDirection, NATS_SUBJECTS } from '@eventhub/shared-types';
import { CreateEventInput } from './dto/create-event.input';
import { UpdateEventInput } from './dto/update-event.input';
import { EventFilterInput, EventSortInput } from './dto/event-filter.input';
import { Prisma } from '.prisma/event-client';
import { v4 as uuid } from 'uuid';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  async create(input: CreateEventInput, organizerId: string) {
    const slug = generateSlug(input.title);

    const event = await this.prisma.event.create({
      data: {
        title: input.title,
        description: input.description,
        slug,
        type: input.type as any,
        startDate: input.startDate,
        endDate: input.endDate,
        recurrence: input.recurrence ?? Prisma.JsonNull,
        locationId: input.locationId,
        organizerId,
        minAttendees: input.minAttendees,
        maxAttendees: input.maxAttendees,
        pricingType: input.pricingType as any,
        price: input.price,
        currency: input.currency,
        tags: input.tags ?? [],
        images: input.images ?? [],
        metadata: input.metadata ?? {},
        isPublic: input.isPublic,
      },
    });

    await this.nats.publish(NATS_SUBJECTS.EVENT_CREATED, {
      id: uuid(),
      type: NATS_SUBJECTS.EVENT_CREATED,
      source: 'event-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        eventId: event.id,
        title: event.title,
        organizerId: event.organizerId,
        locationId: event.locationId,
        startDate: event.startDate.toISOString(),
        pricingType: event.pricingType,
      },
    });

    return this.toGraphQLEvent(event);
  }

  async update(id: string, input: UpdateEventInput) {
    const existing = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Event not found');

    const data: any = {};
    if (input.title !== undefined) data.title = input.title;
    if (input.description !== undefined) data.description = input.description;
    if (input.type !== undefined) data.type = input.type;
    if (input.startDate !== undefined) data.startDate = input.startDate;
    if (input.endDate !== undefined) data.endDate = input.endDate;
    if (input.recurrence !== undefined) data.recurrence = input.recurrence ?? Prisma.JsonNull;
    if (input.locationId !== undefined) data.locationId = input.locationId;
    if (input.minAttendees !== undefined) data.minAttendees = input.minAttendees;
    if (input.maxAttendees !== undefined) data.maxAttendees = input.maxAttendees;
    if (input.pricingType !== undefined) data.pricingType = input.pricingType;
    if (input.price !== undefined) data.price = input.price;
    if (input.currency !== undefined) data.currency = input.currency;
    if (input.tags !== undefined) data.tags = input.tags;
    if (input.images !== undefined) data.images = input.images;
    if (input.metadata !== undefined) data.metadata = input.metadata;
    if (input.isPublic !== undefined) data.isPublic = input.isPublic;

    const event = await this.prisma.event.update({
      where: { id },
      data,
    });

    await this.nats.publish(NATS_SUBJECTS.EVENT_UPDATED, {
      id: uuid(),
      type: NATS_SUBJECTS.EVENT_UPDATED,
      source: 'event-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { eventId: event.id, changes: Object.keys(data) },
    });

    return this.toGraphQLEvent(event);
  }

  async delete(id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!event) throw new NotFoundException('Event not found');

    await this.prisma.event.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await this.nats.publish(NATS_SUBJECTS.EVENT_DELETED, {
      id: uuid(),
      type: NATS_SUBJECTS.EVENT_DELETED,
      source: 'event-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { eventId: id },
    });

    return true;
  }

  async publish(id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!event) throw new NotFoundException('Event not found');

    if (event.status !== 'DRAFT' && event.status !== 'POSTPONED') {
      throw new BadRequestException(`Cannot publish event with status ${event.status}`);
    }

    const updated = await this.prisma.event.update({
      where: { id },
      data: { status: 'PUBLISHED' },
    });

    await this.nats.publish(NATS_SUBJECTS.EVENT_PUBLISHED, {
      id: uuid(),
      type: NATS_SUBJECTS.EVENT_PUBLISHED,
      source: 'event-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        eventId: event.id,
        title: event.title,
        organizerId: event.organizerId,
        isPublic: event.isPublic,
      },
    });

    return this.toGraphQLEvent(updated);
  }

  async cancel(id: string, reason?: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!event) throw new NotFoundException('Event not found');

    if (event.status === 'CONFIRMED' && !reason) {
      throw new BadRequestException('A reason is required to cancel a confirmed event');
    }

    if (event.status === 'CANCELLED' || event.status === 'COMPLETED') {
      throw new BadRequestException(`Cannot cancel event with status ${event.status}`);
    }

    const updated = await this.prisma.event.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledReason: reason },
    });

    await this.nats.publish(NATS_SUBJECTS.EVENT_CANCELLED, {
      id: uuid(),
      type: NATS_SUBJECTS.EVENT_CANCELLED,
      source: 'event-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        eventId: event.id,
        title: event.title,
        organizerId: event.organizerId,
        reason,
      },
    });

    return this.toGraphQLEvent(updated);
  }

  async findById(id: string) {
    const event = await this.prisma.event.findFirst({
      where: { id, deletedAt: null },
    });
    if (!event) return null;
    return this.toGraphQLEvent(event);
  }

  async findBySlug(slug: string) {
    const event = await this.prisma.event.findFirst({
      where: { slug, deletedAt: null },
    });
    if (!event) return null;
    return this.toGraphQLEvent(event);
  }

  async findMany(
    filter?: EventFilterInput,
    sort?: EventSortInput,
    first: number = 20,
    after?: string,
  ) {
    const where: Prisma.EventWhereInput = { deletedAt: null };

    if (filter) {
      if (filter.type?.length) where.type = { in: filter.type as any[] };
      if (filter.status?.length) where.status = { in: filter.status as any[] };
      if (filter.pricingType?.length) where.pricingType = { in: filter.pricingType as any[] };
      if (filter.tags?.length) where.tags = { hasSome: filter.tags };
      if (filter.isPublic !== undefined) where.isPublic = filter.isPublic;
      if (filter.organizerId) where.organizerId = filter.organizerId;
      if (filter.startDateFrom || filter.startDateTo) {
        where.startDate = {};
        if (filter.startDateFrom) where.startDate.gte = filter.startDateFrom;
        if (filter.startDateTo) where.startDate.lte = filter.startDateTo;
      }
      if (filter.search) {
        // Use PostgreSQL full-text search via raw filter
        (where as any).AND = [
          ...(Array.isArray((where as any).AND) ? (where as any).AND : []),
          {
            OR: [
              { title: { contains: filter.search, mode: 'insensitive' } },
              { description: { contains: filter.search, mode: 'insensitive' } },
            ],
          },
        ];
      }
    }

    const orderBy: Prisma.EventOrderByWithRelationInput = {};
    const sortField = sort?.field || EventSortField.START_DATE;
    const sortDir = sort?.direction === SortDirection.DESC ? 'desc' : 'asc';

    switch (sortField) {
      case EventSortField.TITLE: orderBy.title = sortDir; break;
      case EventSortField.CREATED_AT: orderBy.createdAt = sortDir; break;
      case EventSortField.CURRENT_ATTENDEES: orderBy.currentAttendees = sortDir; break;
      default: orderBy.startDate = sortDir;
    }

    const cursor = after ? { id: decodeCursor(after) } : undefined;

    const [events, totalCount] = await Promise.all([
      this.prisma.event.findMany({
        where,
        orderBy,
        take: first + 1,
        ...(cursor ? { cursor, skip: 1 } : {}),
      }),
      this.prisma.event.count({ where }),
    ]);

    const hasNextPage = events.length > first;
    const items = hasNextPage ? events.slice(0, first) : events;

    return {
      edges: items.map((e) => ({
        node: this.toGraphQLEvent(e),
        cursor: encodeCursor(e.id),
      })),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: !!after,
        startCursor: items.length > 0 ? encodeCursor(items[0].id) : null,
        endCursor: items.length > 0 ? encodeCursor(items[items.length - 1].id) : null,
      },
      totalCount,
    };
  }

  async upcomingEvents(first: number = 10) {
    const events = await this.prisma.event.findMany({
      where: {
        deletedAt: null,
        status: { in: ['PUBLISHED', 'CONFIRMED'] },
        startDate: { gte: new Date() },
        isPublic: true,
      },
      orderBy: { startDate: 'asc' },
      take: first,
    });
    return events.map((e) => this.toGraphQLEvent(e));
  }

  async searchEvents(query: string, first: number = 20) {
    const tsQuery = query.trim().split(/\s+/).join(' & ');

    const events: any[] = await this.prisma.$queryRaw`
      SELECT *,
        ts_rank(
          to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, '')),
          to_tsquery('english', ${tsQuery})
        ) as rank
      FROM events
      WHERE deleted_at IS NULL
        AND to_tsvector('english', coalesce(title, '') || ' ' || coalesce(description, ''))
            @@ to_tsquery('english', ${tsQuery})
      ORDER BY rank DESC
      LIMIT ${first}
    `;

    return events.map((e) => this.toGraphQLEvent({
      ...e,
      postalCode: e.postal_code,
      locationId: e.location_id,
      organizerId: e.organizer_id,
      minAttendees: e.min_attendees,
      maxAttendees: e.max_attendees,
      currentAttendees: e.current_attendees,
      pricingType: e.pricing_type,
      cancelledReason: e.cancelled_reason,
      deletedAt: e.deleted_at,
      createdAt: e.created_at,
      updatedAt: e.updated_at,
      startDate: e.start_date,
      endDate: e.end_date,
      isPublic: e.is_public,
    }));
  }

  async updateAttendeeCount(eventId: string, delta: number) {
    const event = await this.prisma.event.update({
      where: { id: eventId },
      data: { currentAttendees: { increment: delta } },
    });

    // Auto-confirm if threshold reached
    if (
      event.status === 'PUBLISHED' &&
      event.currentAttendees >= event.minAttendees
    ) {
      const confirmed = await this.prisma.event.update({
        where: { id: eventId },
        data: { status: 'CONFIRMED' },
      });

      await this.nats.publish(NATS_SUBJECTS.EVENT_CONFIRMED, {
        id: uuid(),
        type: NATS_SUBJECTS.EVENT_CONFIRMED,
        source: 'event-service',
        timestamp: new Date().toISOString(),
        correlationId: uuid(),
        data: {
          eventId: confirmed.id,
          title: confirmed.title,
          organizerId: confirmed.organizerId,
          currentAttendees: confirmed.currentAttendees,
          minAttendees: confirmed.minAttendees,
        },
      });
    }

    // Revert to published if below threshold
    if (
      event.status === 'CONFIRMED' &&
      event.currentAttendees < event.minAttendees
    ) {
      await this.prisma.event.update({
        where: { id: eventId },
        data: { status: 'PUBLISHED' },
      });
    }

    return event;
  }

  private toGraphQLEvent(event: any) {
    return {
      ...event,
      price: event.price ? Number(event.price) : null,
      images: Array.isArray(event.images) ? event.images : [],
      isConfirmed: event.currentAttendees >= event.minAttendees,
      isFull: event.maxAttendees != null && event.currentAttendees >= event.maxAttendees,
      spotsRemaining: event.maxAttendees != null ? event.maxAttendees - event.currentAttendees : null,
    };
  }
}
