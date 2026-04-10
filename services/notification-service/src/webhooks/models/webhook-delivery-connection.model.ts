import { ObjectType, Field, Int } from '@nestjs/graphql';
import { WebhookDelivery } from './webhook.model';

@ObjectType()
export class WebhookDeliveryEdge {
  @Field(() => WebhookDelivery)
  node!: WebhookDelivery;

  @Field()
  cursor!: string;
}

@ObjectType()
export class WebhookDeliveryPageInfo {
  @Field() hasNextPage!: boolean;
  @Field() hasPreviousPage!: boolean;
  @Field({ nullable: true }) startCursor?: string;
  @Field({ nullable: true }) endCursor?: string;
}

@ObjectType()
export class WebhookDeliveryConnection {
  @Field(() => [WebhookDeliveryEdge])
  edges!: WebhookDeliveryEdge[];

  @Field(() => WebhookDeliveryPageInfo)
  pageInfo!: WebhookDeliveryPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
