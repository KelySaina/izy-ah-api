import { Module } from '@nestjs/common';
import { LocationsService } from './locations.service';
import { LocationsResolver, EventLocationResolver } from './locations.resolver';

@Module({
  providers: [LocationsService, LocationsResolver, EventLocationResolver],
  exports: [LocationsService],
})
export class LocationsModule {}
