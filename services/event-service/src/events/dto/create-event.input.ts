import { InputType, Field, Int, Float, registerEnumType } from '@nestjs/graphql';
import { IsString, IsOptional, IsEnum, IsInt, IsNumber, Min, IsBoolean, MaxLength, IsArray, IsDate } from 'class-validator';
import { EventType, PricingType } from '@eventhub/shared-types';
import { GraphQLJSON } from 'graphql-scalars';
import { Type } from 'class-transformer';

@InputType()
export class CreateEventInput {
  @Field()
  @IsString()
  @MaxLength(500)
  title!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  description?: string;

  @Field(() => EventType)
  @IsEnum(EventType)
  type!: EventType;

  @Field()
  @Type(() => Date)
  @IsDate()
  startDate!: Date;

  @Field({ nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endDate?: Date;

  @Field(() => GraphQLJSON, { nullable: true })
  @IsOptional()
  recurrence?: any;

  @Field()
  @IsString()
  locationId!: string;

  @Field(() => Int, { defaultValue: 1 })
  @IsInt()
  @Min(1)
  minAttendees!: number;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAttendees?: number;

  @Field(() => PricingType, { defaultValue: PricingType.FREE })
  @IsEnum(PricingType)
  pricingType!: PricingType;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  @Min(0)
  price?: number;

  @Field({ defaultValue: 'EUR' })
  @IsString()
  @MaxLength(3)
  currency!: string;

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

  @Field({ defaultValue: true })
  @IsBoolean()
  isPublic!: boolean;
}
