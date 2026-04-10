import { InputType, Field, Int, Float } from '@nestjs/graphql';
import { IsString, IsOptional, IsEnum, IsInt, IsNumber, Min, IsBoolean, MaxLength, IsArray } from 'class-validator';
import { EventType, PricingType } from '@eventhub/shared-types';
import { GraphQLJSON } from 'graphql-scalars';

@InputType()
export class UpdateEventInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  title?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Field(() => EventType, { nullable: true })
  @IsOptional()
  @IsEnum(EventType)
  type?: EventType;

  @Field({ nullable: true })
  @IsOptional()
  startDate?: Date;

  @Field({ nullable: true })
  @IsOptional()
  endDate?: Date;

  @Field(() => GraphQLJSON, { nullable: true })
  @IsOptional()
  recurrence?: any;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  locationId?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  minAttendees?: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttendees?: number;

  @Field(() => PricingType, { nullable: true })
  @IsOptional()
  @IsEnum(PricingType)
  pricingType?: PricingType;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  images?: string[];

  @Field(() => GraphQLJSON, { nullable: true })
  @IsOptional()
  metadata?: any;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;
}
