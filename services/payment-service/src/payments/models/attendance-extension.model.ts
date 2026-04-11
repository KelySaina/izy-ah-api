import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType('Attendance')
@Directive('@key(fields: "id")')
export class AttendancePaymentExtension {
  @Field(() => ID)
  id!: string;
}
