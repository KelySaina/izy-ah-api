import { ObjectType, Field, ID, Directive } from '@nestjs/graphql';
import { Location } from './location.model';

@ObjectType('Event')
@Directive('@key(fields: "id")')
export class EventLocationExtension {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  @Directive('@external')
  locationId!: string;

  @Field(() => Location, { nullable: true })
  @Directive('@requires(fields: "locationId")')
  location?: Location;
}
