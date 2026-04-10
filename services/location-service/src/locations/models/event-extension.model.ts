import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';

@ObjectType()
@Directive('@key(fields: "id")')
@Directive('@extends')
export class EventLocationExtension {
  @Field(() => ID)
  @Directive('@external')
  id!: string;

  @Field(() => ID)
  @Directive('@external')
  locationId!: string;
}
