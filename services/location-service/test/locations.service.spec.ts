import { LocationsService } from '../src/locations/locations.service';

describe('LocationsService', () => {
  let service: LocationsService;
  let prisma: any;
  let nats: any;

  beforeEach(() => {
    prisma = {
      location: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };
    nats = {
      publish: jest.fn().mockResolvedValue(undefined),
    };
    service = new LocationsService(prisma, nats);
  });

  describe('create', () => {
    it('should create a location and publish event', async () => {
      const input = {
        name: 'Test Venue',
        address: '123 Main St',
        city: 'Paris',
        country: 'FR',
        latitude: 48.8566,
        longitude: 2.3522,
        type: 'INDOOR',
      };
      const created = { id: 'loc-1', ...input, createdAt: new Date(), updatedAt: new Date() };
      prisma.location.create.mockResolvedValue(created);

      const result = await service.create(input as any);

      expect(result.id).toBe('loc-1');
      expect(prisma.location.create).toHaveBeenCalled();
      expect(nats.publish).toHaveBeenCalledWith('location.created', expect.objectContaining({
        type: 'location.created',
        data: expect.objectContaining({ locationId: 'loc-1' }),
      }));
    });
  });

  describe('update', () => {
    it('should update a location', async () => {
      const existing = { id: 'loc-1', name: 'Old Name' };
      prisma.location.findUnique.mockResolvedValue(existing);
      prisma.location.update.mockResolvedValue({ ...existing, name: 'New Name' });

      const result = await service.update('loc-1', { name: 'New Name' } as any);

      expect(result.name).toBe('New Name');
      expect(nats.publish).toHaveBeenCalledWith('location.updated', expect.anything());
    });

    it('should throw NotFoundException for missing location', async () => {
      prisma.location.findUnique.mockResolvedValue(null);

      await expect(service.update('missing', { name: 'x' } as any)).rejects.toThrow('Location not found');
    });
  });

  describe('findById', () => {
    it('should return location by id', async () => {
      const loc = { id: 'loc-1', name: 'Venue' };
      prisma.location.findUnique.mockResolvedValue(loc);

      const result = await service.findById('loc-1');
      expect(result).toEqual(loc);
    });

    it('should return null for missing id', async () => {
      prisma.location.findUnique.mockResolvedValue(null);
      const result = await service.findById('missing');
      expect(result).toBeNull();
    });
  });

  describe('findMany', () => {
    it('should paginate locations', async () => {
      const locations = [
        { id: 'loc-1', name: 'A' },
        { id: 'loc-2', name: 'B' },
      ];
      prisma.location.findMany.mockResolvedValue(locations);
      prisma.location.count.mockResolvedValue(2);

      const result = await service.findMany('Paris', undefined, undefined, 20);

      expect(result.edges).toHaveLength(2);
      expect(result.totalCount).toBe(2);
      expect(result.pageInfo.hasNextPage).toBe(false);
    });
  });
});
