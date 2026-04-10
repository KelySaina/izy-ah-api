import { ObjectType, Field, ID, Int } from '@nestjs/graphql';
import { Directive } from '@nestjs/graphql';
import { WebhookEventType } from '@eventhub/shared-types';
import { registerEnumType } from '@nestjs/graphql';

registerEnumType(WebhookEventType, { name: 'WebhookEventType' });

@ObjectType()
@Directive('@key(fields: "id")')
export class Webhook {
  @Field(() => ID)
  id!: string;

  @Field()
  url!: string;

  @Field(() => [WebhookEventType])
  events!: WebhookEventType[];

  @Field()
  isActive!: boolean;

  @Field(() => Int)
  failureCount!: number;

  @Field({ nullable: true })
  lastTriggered?: Date;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class WebhookDelivery {
  @Field(() => ID)
  id!: string;

  @Field()
  eventType!: string;

  @Field(() => Int, { nullable: true })
  responseStatus?: number;

  @Field()
  success!: boolean;

  @Field(() => Int)
  attempt!: number;

  @Field(() => Int, { nullable: true })
  durationMs?: number;

  @Field()
  createdAt!: Date;
}
