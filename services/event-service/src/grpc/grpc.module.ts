import { Module } from '@nestjs/common';
import { EventGrpcController } from './event-grpc.controller';
import { EventsModule } from '../events/events.module';

@Module({
  imports: [EventsModule],
  controllers: [EventGrpcController],
})
export class GrpcModule {}
