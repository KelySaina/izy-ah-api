import { ObjectType, Field, Int } from '@nestjs/graphql';
import { Attendance } from './attendance.model';

@ObjectType()
export class AttendanceEdge {
  @Field(() => Attendance)
  node!: Attendance;

  @Field()
  cursor!: string;
}

@ObjectType()
export class AttendancePageInfo {
  @Field() hasNextPage!: boolean;
  @Field() hasPreviousPage!: boolean;
  @Field({ nullable: true }) startCursor?: string;
  @Field({ nullable: true }) endCursor?: string;
}

@ObjectType()
export class AttendanceConnection {
  @Field(() => [AttendanceEdge])
  edges!: AttendanceEdge[];

  @Field(() => AttendancePageInfo)
  pageInfo!: AttendancePageInfo;

  @Field(() => Int)
  totalCount!: number;
}
