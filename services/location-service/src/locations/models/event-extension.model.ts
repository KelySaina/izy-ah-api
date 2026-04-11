import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType('Event')
@Directive('@key(fields: "id")')
export class EventLocationExtension {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  locationId!: string;
}
