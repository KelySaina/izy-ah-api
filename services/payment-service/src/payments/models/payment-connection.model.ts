import { ObjectType, Field, Int } from '@nestjs/graphql';
import { Payment } from './payment.model';

@ObjectType()
export class PaymentEdge {
  @Field(() => Payment)
  node!: Payment;

  @Field()
  cursor!: string;
}

@ObjectType()
export class PaymentPageInfo {
  @Field() hasNextPage!: boolean;
  @Field() hasPreviousPage!: boolean;
  @Field({ nullable: true }) startCursor?: string;
  @Field({ nullable: true }) endCursor?: string;
}

@ObjectType()
export class PaymentConnection {
  @Field(() => [PaymentEdge])
  edges!: PaymentEdge[];

  @Field(() => PaymentPageInfo)
  pageInfo!: PaymentPageInfo;

  @Field(() => Int)
  totalCount!: number;
}
