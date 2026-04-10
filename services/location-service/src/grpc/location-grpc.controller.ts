import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { LocationsService } from '../locations/locations.service';

@Controller()
export class LocationGrpcController {
  constructor(private readonly locationsService: LocationsService) {}

  @GrpcMethod('LocationService', 'GetLocation')
  async getLocation(data: { location_id: string }) {
    const location = await this.locationsService.findById(data.location_id);
    if (!location) {
      return { id: '', name: '', city: '', country: '', latitude: 0, longitude: 0 };
    }

    return {
      id: location.id,
      name: location.name,
      city: location.city,
      country: location.country,
      latitude: location.latitude,
      longitude: location.longitude,
    };
  }
}
