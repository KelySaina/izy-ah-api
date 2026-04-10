import { ObjectType, Field, ID } from '@nestjs/graphql';

@ObjectType()
export class ApiKey {
  @Field(() => ID)
  id!: string;

  @Field()
  name!: string;

  @Field()
  prefix!: string;

  @Field(() => [String])
  scopes!: string[];

  @Field()
  isActive!: boolean;

  @Field({ nullable: true })
  expiresAt?: Date;

  @Field({ nullable: true })
  lastUsedAt?: Date;

  @Field()
  createdAt!: Date;
}

@ObjectType()
export class ApiKeyWithSecret {
  @Field(() => ApiKey)
  apiKey!: ApiKey;

  @Field()
  secret!: string;
}
