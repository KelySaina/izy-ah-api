import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType('Event')
@Directive('@key(fields: "id")')
export class EventAttendeeExtension {
  @Field(() => ID)
  id!: string;
}
