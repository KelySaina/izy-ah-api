import { Global, Module } from '@nestjs/common';
import { EventGrpcClient } from './event-grpc.client';

@Global()
@Module({
  providers: [EventGrpcClient],
  exports: [EventGrpcClient],
})
export class GrpcClientModule {}
