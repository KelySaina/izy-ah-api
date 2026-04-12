import { Resolver, Query, Mutation, Args, Int, Float, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { Location } from './models/location.model';
import { LocationConnection } from './models/location-connection.model';
import { EventLocationExtension } from './models/event-extension.model';
import { LocationsService } from './locations.service';
import { CreateLocationInput, UpdateLocationInput } from './dto/location.input';
import { LocationType } from '@eventhub/shared-types';

@Resolver(() => Location)
export class LocationsResolver {
  constructor(private readonly locationsService: LocationsService) {}

  @Query(() => LocationConnection)
  async locations(
    @Args('city', { nullable: true }) city?: string,
    @Args('country', { nullable: true }) country?: string,
    @Args('type', { type: () => LocationType, nullable: true }) type?: LocationType,
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
  ): Promise<LocationConnection> {
    return this.locationsService.findMany(city, country, type, first, after) as any;
  }

  @Query(() => Location, { nullable: true })
  async location(@Args('id') id: string): Promise<Location | null> {
    return this.locationsService.findById(id) as any;
  }

  @Query(() => [Location])
  async nearbyLocations(
    @Args('latitude', { type: () => Float }) latitude: number,
    @Args('longitude', { type: () => Float }) longitude: number,
    @Args('radiusKm', { type: () => Float, defaultValue: 10 }) radiusKm: number,
    @Args('first', { type: () => Int, defaultValue: 20 }) first: number,
  ): Promise<Location[]> {
    return this.locationsService.findNearby(latitude, longitude, radiusKm, first) as any;
  }

  @Mutation(() => Location)
  async createLocation(@Args('input') input: CreateLocationInput): Promise<Location> {
    return this.locationsService.create(input) as any;
  }

  @Mutation(() => Location)
  async updateLocation(
    @Args('id') id: string,
    @Args('input') input: UpdateLocationInput,
  ): Promise<Location> {
    return this.locationsService.update(id, input) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.locationsService.findById(reference.id);
  }
}

@Resolver(() => EventLocationExtension)
export class EventLocationResolver {
  constructor(private readonly locationsService: LocationsService) {}

  @ResolveField(() => Location)
  async location(@Parent() event: EventLocationExtension): Promise<Location | null> {
    if (!event.locationId) return null;
    return this.locationsService.findById(event.locationId) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string; locationId?: string }) {
    return reference;
  }
}
