import { InputType, Field, Float, Int } from '@nestjs/graphql';
import { IsString, IsOptional, IsEnum, IsNumber, IsInt, Min, MaxLength } from 'class-validator';
import { LocationType } from '@eventhub/shared-types';
import { GraphQLJSON } from 'graphql-scalars';

@InputType()
export class CreateLocationInput {
  @Field()
  @IsString()
  @MaxLength(500)
  name!: string;

  @Field()
  @IsString()
  @MaxLength(1000)
  address!: string;

  @Field()
  @IsString()
  @MaxLength(255)
  city!: string;

  @Field()
  @IsString()
  @MaxLength(3)
  country!: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @Field(() => Float)
  @IsNumber()
  latitude!: number;

  @Field(() => Float)
  @IsNumber()
  longitude!: number;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  placeId?: string;

  @Field(() => LocationType)
  @IsEnum(LocationType)
  type!: LocationType;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @Field(() => GraphQLJSON, { nullable: true })
  @IsOptional()
  metadata?: any;
}

@InputType()
export class UpdateLocationInput {
  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  name?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  address?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  city?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  country?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  latitude?: number;

  @Field(() => Float, { nullable: true })
  @IsOptional()
  @IsNumber()
  longitude?: number;

  @Field(() => LocationType, { nullable: true })
  @IsOptional()
  @IsEnum(LocationType)
  type?: LocationType;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  @IsInt()
  @Min(1)
  capacity?: number;

  @Field(() => GraphQLJSON, { nullable: true })
  @IsOptional()
  metadata?: any;
}
