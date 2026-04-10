import { Module } from '@nestjs/common';
import { LocationGrpcController } from './location-grpc.controller';
import { LocationsModule } from '../locations/locations.module';

@Module({
  imports: [LocationsModule],
  controllers: [LocationGrpcController],
})
export class GrpcModule {}
