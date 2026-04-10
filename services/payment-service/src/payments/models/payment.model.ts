import { ObjectType, Field, ID, Float, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { PricingType, PaymentStatus } from '@eventhub/shared-types';

registerEnumType(PricingType, { name: 'PricingType' });
registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

@ObjectType()
@Directive('@key(fields: "id")')
export class Payment {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  attendanceId!: string;

  @Field(() => ID)
  eventId!: string;

  @Field(() => ID)
  userId!: string;

  @Field(() => Float)
  amount!: number;

  @Field()
  currency!: string;

  @Field(() => PricingType)
  pricingType!: PricingType;

  @Field(() => PaymentStatus)
  status!: PaymentStatus;

  @Field({ nullable: true })
  paymentProvider?: string;

  @Field(() => Float, { nullable: true })
  refundAmount?: number;

  @Field({ nullable: true })
  refundReason?: string;

  @Field({ nullable: true })
  paidAt?: Date;

  @Field({ nullable: true })
  refundedAt?: Date;

  @Field()
  createdAt!: Date;
}
