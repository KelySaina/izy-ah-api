import { Module } from '@nestjs/common';
import { EventGrpcClient } from './event-grpc.client';

@Module({
  providers: [EventGrpcClient],
  exports: [EventGrpcClient],
})
export class GrpcClientModule {}
