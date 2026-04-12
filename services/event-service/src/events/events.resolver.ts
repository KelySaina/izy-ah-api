import { Resolver, Query, Mutation, Args, Int, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, UseInterceptors } from '@nestjs/common';
import { Event } from './models/event.model';
import { EventConnection } from './models/event-connection.model';
import { EventOccurrence } from './models/event-occurrence.model';
import { UserExtension } from './models/user-extension.model';
import { EventsService } from './events.service';
import { RecurrenceService } from '../recurrence/recurrence.service';
import { CreateEventInput } from './dto/create-event.input';
import { UpdateEventInput } from './dto/update-event.input';
import { EventFilterInput, EventSortInput } from './dto/event-filter.input';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { IdempotencyInterceptor } from '@eventhub/shared-utils';

@Resolver(() => Event)
export class EventsResolver {
  constructor(
    private readonly eventsService: EventsService,
    private readonly recurrenceService: RecurrenceService,
  ) {}

  @Query(() => EventConnection)
  async events(
    @Args('filter', { nullable: true }) filter?: EventFilterInput,
    @Args('sort', { nullable: true }) sort?: EventSortInput,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<EventConnection> {
    return this.eventsService.findMany(filter, sort, first, after) as any;
  }

  @Query(() => Event, { nullable: true })
  async event(
    @Args('id', { nullable: true }) id?: string,
    @Args('slug', { nullable: true }) slug?: string,
  ): Promise<Event | null> {
    if (id) return this.eventsService.findById(id) as any;
    if (slug) return this.eventsService.findBySlug(slug) as any;
    return null;
  }

  @Query(() => [Event])
  async upcomingEvents(
    @Args('first', { type: () => Int, defaultValue: 10 }) first?: number,
  ): Promise<Event[]> {
    return this.eventsService.upcomingEvents(first) as any;
  }

  @Query(() => [Event])
  async searchEvents(
    @Args('query') query: string,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
  ): Promise<Event[]> {
    return this.eventsService.searchEvents(query, first) as any;
  }

  @Query(() => [EventOccurrence])
  async generateOccurrences(
    @Args('eventId') eventId: string,
    @Args('from') from: Date,
    @Args('to') to: Date,
  ): Promise<EventOccurrence[]> {
    return this.recurrenceService.expandOccurrences(eventId, from, to) as any;
  }

  @Mutation(() => Event)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  @UseInterceptors(IdempotencyInterceptor)
  async createEvent(
    @Args('input') input: CreateEventInput,
    @CurrentUser() user?: { userId: string },
  ): Promise<Event> {
    const organizerId = user?.userId;
    if (!organizerId) throw new Error('Authentication required');
    return this.eventsService.create(input, organizerId) as any;
  }

  @Mutation(() => Event)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  async updateEvent(
    @Args('id') id: string,
    @Args('input') input: UpdateEventInput,
    @CurrentUser() user?: { userId: string },
  ): Promise<Event> {
    return this.eventsService.update(id, input) as any;
  }

  @Mutation(() => Boolean)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  async deleteEvent(
    @Args('id') id: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<boolean> {
    return this.eventsService.delete(id);
  }

  @Mutation(() => Event)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  async publishEvent(@Args('id') id: string): Promise<Event> {
    return this.eventsService.publish(id) as any;
  }

  @Mutation(() => Event)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  async cancelEvent(
    @Args('id') id: string,
    @Args('reason', { nullable: true }) reason?: string,
  ): Promise<Event> {
    return this.eventsService.cancel(id, reason) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.eventsService.findById(reference.id);
  }
}

@Resolver(() => UserExtension)
export class UserEventsResolver {
  constructor(private readonly eventsService: EventsService) {}

  @ResolveField(() => EventConnection)
  async organizedEvents(
    @Parent() user: UserExtension,
    @Args('filter', { nullable: true }) filter?: EventFilterInput,
    @Args('sort', { nullable: true }) sort?: EventSortInput,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<EventConnection> {
    const mergedFilter = { ...filter, organizerId: user.id };
    return this.eventsService.findMany(mergedFilter, sort, first, after) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return { __typename: 'User', id: reference.id };
  }
}
