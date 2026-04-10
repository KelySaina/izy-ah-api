import { ObjectType, Field, ID, Float, Int, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { EventType, EventStatus, PricingType } from '@eventhub/shared-types';
import { GraphQLJSON } from 'graphql-scalars';

registerEnumType(EventType, { name: 'EventType' });
registerEnumType(EventStatus, { name: 'EventStatus' });
registerEnumType(PricingType, { name: 'PricingType' });

@ObjectType()
@Directive('@key(fields: "id")')
export class Event {
  @Field(() => ID)
  id!: string;

  @Field()
  title!: string;

  @Field({ nullable: true })
  description?: string;

  @Field()
  slug!: string;

  @Field(() => EventType)
  type!: EventType;

  @Field(() => EventStatus)
  status!: EventStatus;

  @Field()
  startDate!: Date;

  @Field({ nullable: true })
  endDate?: Date;

  @Field(() => GraphQLJSON, { nullable: true })
  recurrence?: any;

  @Field(() => ID)
  locationId!: string;

  @Field(() => ID)
  organizerId!: string;

  @Field(() => Int)
  minAttendees!: number;

  @Field(() => Int, { nullable: true })
  maxAttendees?: number;

  @Field(() => Int)
  currentAttendees!: number;

  @Field(() => PricingType)
  pricingType!: PricingType;

  @Field(() => Float, { nullable: true })
  price?: number;

  @Field()
  currency!: string;

  @Field(() => [String])
  tags!: string[];

  @Field(() => [String])
  images!: string[];

  @Field(() => GraphQLJSON, { nullable: true })
  metadata?: any;

  @Field()
  isPublic!: boolean;

  @Field()
  isConfirmed!: boolean;

  @Field()
  isFull!: boolean;

  @Field(() => Int, { nullable: true })
  spotsRemaining?: number;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
