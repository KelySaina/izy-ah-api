import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { CreateLocationInput, UpdateLocationInput } from './dto/location.input';
import { encodeCursor, decodeCursor } from '@eventhub/shared-utils';
import { v4 as uuid } from 'uuid';
import { Prisma } from '@prisma/client';

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  async create(input: CreateLocationInput) {
    const location = await this.prisma.location.create({
      data: {
        name: input.name,
        address: input.address,
        city: input.city,
        country: input.country,
        postalCode: input.postalCode,
        latitude: input.latitude,
        longitude: input.longitude,
        placeId: input.placeId,
        type: input.type as any,
        capacity: input.capacity,
        metadata: input.metadata ?? {},
      },
    });

    await this.nats.publish('location.created', {
      id: uuid(),
      type: 'location.created',
      source: 'location-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { locationId: location.id, name: location.name, city: location.city },
    });

    return location;
  }

  async update(id: string, input: UpdateLocationInput) {
    const existing = await this.prisma.location.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Location not found');

    const location = await this.prisma.location.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.address !== undefined && { address: input.address }),
        ...(input.city !== undefined && { city: input.city }),
        ...(input.country !== undefined && { country: input.country }),
        ...(input.postalCode !== undefined && { postalCode: input.postalCode }),
        ...(input.latitude !== undefined && { latitude: input.latitude }),
        ...(input.longitude !== undefined && { longitude: input.longitude }),
        ...(input.type !== undefined && { type: input.type as any }),
        ...(input.capacity !== undefined && { capacity: input.capacity }),
        ...(input.metadata !== undefined && { metadata: input.metadata }),
      },
    });

    await this.nats.publish('location.updated', {
      id: uuid(),
      type: 'location.updated',
      source: 'location-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { locationId: location.id },
    });

    return location;
  }

  async findById(id: string) {
    return this.prisma.location.findUnique({ where: { id } });
  }

  async findMany(
    city?: string,
    country?: string,
    type?: string,
    first: number = 20,
    after?: string,
  ) {
    const where: Prisma.LocationWhereInput = {};
    if (city) where.city = { equals: city, mode: 'insensitive' };
    if (country) where.country = country;
    if (type) where.type = type as any;

    const cursor = after ? { id: decodeCursor(after) } : undefined;

    const [locations, totalCount] = await Promise.all([
      this.prisma.location.findMany({
        where,
        take: first + 1,
        orderBy: { name: 'asc' },
        ...(cursor ? { cursor, skip: 1 } : {}),
      }),
      this.prisma.location.count({ where }),
    ]);

    const hasNextPage = locations.length > first;
    const items = hasNextPage ? locations.slice(0, first) : locations;

    return {
      edges: items.map((loc) => ({
        node: loc,
        cursor: encodeCursor(loc.id),
      })),
      pageInfo: {
        hasNextPage,
        hasPreviousPage: !!after,
        startCursor: items.length > 0 ? encodeCursor(items[0].id) : null,
        endCursor: items.length > 0 ? encodeCursor(items[items.length - 1].id) : null,
      },
      totalCount,
    };
  }

  async findNearby(latitude: number, longitude: number, radiusKm: number, first: number = 20) {
    // Use Prisma raw query for PostGIS-like distance calculation
    // For full PostGIS, use ST_DWithin. Here we use Haversine approximation.
    const radiusMeters = radiusKm * 1000;

    const locations: any[] = await this.prisma.$queryRaw`
      SELECT *,
        (6371000 * acos(
          cos(radians(${latitude})) * cos(radians(latitude)) *
          cos(radians(longitude) - radians(${longitude})) +
          sin(radians(${latitude})) * sin(radians(latitude))
        )) as distance_meters
      FROM locations
      WHERE (6371000 * acos(
          cos(radians(${latitude})) * cos(radians(latitude)) *
          cos(radians(longitude) - radians(${longitude})) +
          sin(radians(${latitude})) * sin(radians(latitude))
        )) <= ${radiusMeters}
      ORDER BY distance_meters ASC
      LIMIT ${first}
    `;

    return locations.map((loc) => ({
      ...loc,
      distanceKm: loc.distance_meters / 1000,
      postalCode: loc.postal_code,
      placeId: loc.place_id,
      createdAt: loc.created_at,
      updatedAt: loc.updated_at,
    }));
  }
}
