import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType('User')
@Directive('@key(fields: "id")')
export class UserAttendanceExtension {
  @Field(() => ID)
  id!: string;
}
