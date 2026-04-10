import { InputType, Field, Float, registerEnumType } from '@nestjs/graphql';
import { IsOptional, IsString, IsArray, IsEnum, IsNumber, IsBoolean } from 'class-validator';
import { EventType, EventStatus, PricingType, SortDirection, EventSortField } from '@eventhub/shared-types';

registerEnumType(SortDirection, { name: 'SortDirection' });
registerEnumType(EventSortField, { name: 'EventSortField' });

@InputType()
export class NearLocationInput {
  @Field(() => Float)
  @IsNumber()
  latitude!: number;

  @Field(() => Float)
  @IsNumber()
  longitude!: number;

  @Field(() => Float, { defaultValue: 10 })
  @IsNumber()
  radiusKm!: number;
}

@InputType()
export class EventFilterInput {
  @Field(() => [EventType], { nullable: true })
  @IsOptional()
  @IsArray()
  type?: EventType[];

  @Field(() => [EventStatus], { nullable: true })
  @IsOptional()
  @IsArray()
  status?: EventStatus[];

  @Field(() => [PricingType], { nullable: true })
  @IsOptional()
  @IsArray()
  pricingType?: PricingType[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  city?: string;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  country?: string;

  @Field(() => [String], { nullable: true })
  @IsOptional()
  @IsArray()
  tags?: string[];

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  search?: string;

  @Field({ nullable: true })
  @IsOptional()
  startDateFrom?: Date;

  @Field({ nullable: true })
  @IsOptional()
  startDateTo?: Date;

  @Field({ nullable: true })
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @Field({ nullable: true })
  @IsOptional()
  @IsString()
  organizerId?: string;

  @Field(() => NearLocationInput, { nullable: true })
  @IsOptional()
  nearLocation?: NearLocationInput;
}

@InputType()
export class EventSortInput {
  @Field(() => EventSortField, { defaultValue: EventSortField.START_DATE })
  @IsEnum(EventSortField)
  field!: EventSortField;

  @Field(() => SortDirection, { defaultValue: SortDirection.ASC })
  @IsEnum(SortDirection)
  direction!: SortDirection;
}
