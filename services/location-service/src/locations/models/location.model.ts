import { ObjectType, Field, ID, Float, Int, registerEnumType } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { LocationType } from '@eventhub/shared-types';

registerEnumType(LocationType, { name: 'LocationType' });

@ObjectType()
@Directive('@key(fields: "id")')
export class Location {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  address!: string;

  @Field()
  city!: string;

  @Field()
  country!: string;

  @Field({ nullable: true })
  postalCode?: string;

  @Field(() => Float)
  latitude!: number;

  @Field(() => Float)
  longitude!: number;

  @Field({ nullable: true })
  placeId?: string;

  @Field(() => LocationType)
  type!: LocationType;

  @Field(() => Int, { nullable: true })
  capacity?: number;

  @Field(() => Float, { nullable: true })
  distanceKm?: number;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
