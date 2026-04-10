import { ObjectType, Field, Int } from '@nestjs/graphql';
import { Location } from './location.model';

@ObjectType()
export class LocationEdge {
  @Field(() => Location)
  node!: Location;

  @Field()
  cursor!: string;
}

@ObjectType()
export class LocationPageInfo {
  @Field()
  hasNextPage!: boolean;

  @Field()
  hasPreviousPage!: boolean;

  @Field({ nullable: true })
  startCursor?: string;

  @Field({ nullable: true })
  endCursor?: string;
}

@ObjectType()
export class LocationConnection {
  @Field(() => [LocationEdge])
  edges!: LocationEdge[];

  @Field(() => LocationPageInfo)
  pageInfo!: LocationPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
