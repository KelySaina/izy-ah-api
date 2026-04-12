import { Resolver, Mutation, Args, Int, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseGuards, UseInterceptors } from '@nestjs/common';
import { Attendance } from './models/attendance.model';
import { AttendanceConnection } from './models/attendance-connection.model';
import { EventAttendeeExtension } from './models/event-extension.model';
import { UserAttendanceExtension } from './models/user-extension.model';
import { AttendanceService } from './attendance.service';
import { AttendanceStatus } from '@eventhub/shared-types';
import { RolesGuard, Roles } from '../auth/roles.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { IdempotencyInterceptor } from '@eventhub/shared-utils';
import { EventGrpcClient } from '../grpc/event-grpc.client';

@Resolver(() => Attendance)
export class AttendanceResolver {
  constructor(
    private readonly attendanceService: AttendanceService,
    private readonly eventGrpcClient: EventGrpcClient,
  ) {}

  @Mutation(() => Attendance)
  @UseInterceptors(IdempotencyInterceptor)
  async attendEvent(
    @Args('eventId') eventId: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<Attendance> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    const eventDetails = await this.eventGrpcClient.getEventDetails(eventId);
    const maxAttendees = eventDetails.maxAttendees ?? null;
    const eventContext = {
      pricingType: eventDetails.pricingType,
      price: eventDetails.price,
      currency: eventDetails.currency,
    };
    return this.attendanceService.attendEvent(eventId, userId, maxAttendees, eventContext) as any;
  }

  @Mutation(() => Boolean)
  async cancelAttendance(
    @Args('eventId') eventId: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<boolean> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.attendanceService.cancelAttendance(eventId, userId);
  }

  @Mutation(() => Attendance)
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'ORGANIZER')
  async updateAttendanceStatus(
    @Args('eventId') eventId: string,
    @Args('userId') userId: string,
    @Args('status', { type: () => AttendanceStatus }) status: AttendanceStatus,
  ): Promise<Attendance> {
    return this.attendanceService.updateStatus(eventId, userId, status) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.attendanceService.findById(reference.id);
  }
}

@Resolver(() => EventAttendeeExtension)
export class EventAttendeesResolver {
  constructor(private readonly attendanceService: AttendanceService) {}

  @ResolveField(() => AttendanceConnection)
  async attendees(
    @Parent() event: EventAttendeeExtension,
    @Args('status', { type: () => AttendanceStatus, nullable: true }) status?: AttendanceStatus,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<AttendanceConnection> {
    return this.attendanceService.findByEventId(event.id, status as string, first, after) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return { __typename: 'Event', id: reference.id };
  }
}

@Resolver(() => UserAttendanceExtension)
export class UserAttendanceResolver {
  constructor(private readonly attendanceService: AttendanceService) {}

  @ResolveField(() => AttendanceConnection)
  async attendingEvents(
    @Parent() user: UserAttendanceExtension,
    @Args('status', { type: () => AttendanceStatus, nullable: true }) status?: AttendanceStatus,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<AttendanceConnection> {
    return this.attendanceService.findByUserId(user.id, status as string, first, after) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return { __typename: 'User', id: reference.id };
  }
}
