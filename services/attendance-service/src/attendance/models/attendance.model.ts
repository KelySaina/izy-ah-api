import { ObjectType, Field, ID, Float, Int, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { AttendanceStatus, PaymentStatus } from '@eventhub/shared-types';

registerEnumType(AttendanceStatus, { name: 'AttendanceStatus' });
registerEnumType(PaymentStatus, { name: 'PaymentStatus' });

@ObjectType()
@Directive('@key(fields: "id")')
export class Attendance {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  eventId!: string;

  @Field(() => ID)
  userId!: string;

  @Field(() => AttendanceStatus)
  status!: AttendanceStatus;

  @Field(() => Float, { nullable: true })
  paidAmount?: number;

  @Field(() => PaymentStatus)
  paymentStatus!: PaymentStatus;

  @Field(() => Int, { nullable: true })
  waitlistPosition?: number;

  @Field()
  registeredAt!: Date;

  @Field({ nullable: true })
  confirmedAt?: Date;

  @Field({ nullable: true })
  cancelledAt?: Date;
}
