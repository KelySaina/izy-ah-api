import { Resolver, Subscription, Args, Int, ID, ObjectType, Field } from '@nestjs/graphql';
import { Inject } from '@nestjs/common';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import { PUB_SUB } from './pubsub.provider';

export { PUB_SUB };

@ObjectType()
export class AttendeeCountPayload {
  @Field(() => ID)
  eventId!: string;

  @Field(() => Int)
  currentAttendees!: number;

  @Field(() => Int, { nullable: true })
  spotsRemaining?: number;

  @Field()
  isConfirmed!: boolean;

  @Field()
  isFull!: boolean;
}

@ObjectType()
export class EventPayload {
  @Field(() => ID)
  eventId!: string;

  @Field({ nullable: true })
  title?: string;

  @Field({ nullable: true })
  organizerId?: string;

  @Field({ nullable: true })
  reason?: string;
}

@ObjectType()
export class AttendancePayload {
  @Field(() => ID)
  attendanceId!: string;

  @Field(() => ID)
  eventId!: string;

  @Field(() => ID)
  userId!: string;
}

@Resolver()
export class SubscriptionsResolver {
  constructor(@Inject(PUB_SUB) private readonly pubSub: RedisPubSub) {}

  @Subscription(() => AttendeeCountPayload, {
    filter: (payload: any, variables: any) =>
      payload.attendeeCountChanged.eventId === variables.eventId,
  })
  attendeeCountChanged(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('attendeeCountChanged');
  }

  @Subscription(() => EventPayload, {
    filter: (payload: any, variables: any) =>
      payload.eventUpdated.eventId === variables.eventId,
  })
  eventUpdated(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('eventUpdated');
  }

  @Subscription(() => EventPayload, {
    filter: (payload: any, variables: any) =>
      payload.eventCancelled.eventId === variables.eventId,
  })
  eventCancelled(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('eventCancelled');
  }

  @Subscription(() => EventPayload, {
    filter: (payload: any, variables: any) =>
      payload.eventConfirmed.eventId === variables.eventId,
  })
  eventConfirmed(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('eventConfirmed');
  }

  @Subscription(() => AttendancePayload, {
    filter: (payload: any, variables: any) =>
      payload.attendeeJoined.eventId === variables.eventId,
  })
  attendeeJoined(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('attendeeJoined');
  }

  @Subscription(() => AttendancePayload, {
    filter: (payload: any, variables: any) =>
      payload.attendeeLeft.eventId === variables.eventId,
  })
  attendeeLeft(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('attendeeLeft');
  }

  @Subscription(() => AttendancePayload, {
    filter: (payload: any, variables: any) =>
      payload.waitlistPromoted.eventId === variables.eventId,
  })
  waitlistPromoted(@Args('eventId', { type: () => ID }) _eventId: string) {
    return this.pubSub.asyncIterator('waitlistPromoted');
  }

  @Subscription(() => EventPayload, {
    filter: (payload: any, variables: any) =>
      payload.newEventInCity.city === variables.city,
  })
  newEventInCity(@Args('city') _city: string) {
    return this.pubSub.asyncIterator('newEventInCity');
  }

  @Subscription(() => EventPayload)
  newPublicEvent() {
    return this.pubSub.asyncIterator('newPublicEvent');
  }
}
