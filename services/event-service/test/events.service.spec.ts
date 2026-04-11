import { EventsService } from '../src/events/events.service';

describe('EventsService', () => {
  let service: EventsService;
  let mockPrisma: any;
  let mockNats: any;

  beforeEach(() => {
    mockPrisma = {
      event: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
    };
    mockNats = {
      publish: jest.fn().mockResolvedValue(undefined),
    };
    service = new EventsService(mockPrisma, mockNats);
  });

  describe('create', () => {
    it('should create an event with auto-generated slug', async () => {
      const input = {
        title: 'Yoga in the Park',
        type: 'MEETUP',
        startDate: new Date('2026-06-01'),
        locationId: 'loc1',
        minAttendees: 5,
        pricingType: 'FREE',
      };

      const mockEvent = {
        id: 'evt1',
        ...input,
        slug: 'yoga-in-the-park-abc1',
        status: 'DRAFT',
        currentAttendees: 0,
        currency: 'EUR',
        tags: [],
        images: [],
        metadata: {},
        isPublic: true,
        maxAttendees: null,
        price: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPrisma.event.create.mockResolvedValue(mockEvent);

      const result = await service.create(input as any, 'org1');

      expect(mockPrisma.event.create).toHaveBeenCalled();
      expect(mockNats.publish).toHaveBeenCalledWith(
        'event.created',
        expect.objectContaining({ type: 'event.created' }),
      );
      expect(result.id).toBe('evt1');
    });
  });

  describe('publish', () => {
    it('should transition DRAFT to PUBLISHED', async () => {
      mockPrisma.event.findFirst.mockResolvedValue({ id: 'evt1', status: 'DRAFT', title: 'Test', organizerId: 'org1', isPublic: true });
      mockPrisma.event.update.mockResolvedValue({ id: 'evt1', status: 'PUBLISHED', currentAttendees: 0, minAttendees: 1, maxAttendees: null, tags: [], images: [] });

      const result = await service.publish('evt1');
      expect(result.status).toBe('PUBLISHED');
    });

    it('should reject publishing a CANCELLED event', async () => {
      mockPrisma.event.findFirst.mockResolvedValue({ id: 'evt1', status: 'CANCELLED' });

      await expect(service.publish('evt1')).rejects.toThrow();
    });
  });

  describe('cancel', () => {
    it('should require reason for confirmed events', async () => {
      mockPrisma.event.findFirst.mockResolvedValue({ id: 'evt1', status: 'CONFIRMED' });

      await expect(service.cancel('evt1')).rejects.toThrow('reason is required');
    });

    it('should cancel a published event', async () => {
      mockPrisma.event.findFirst.mockResolvedValue({ id: 'evt1', status: 'PUBLISHED', title: 'Test', organizerId: 'org1' });
      mockPrisma.event.update.mockResolvedValue({ id: 'evt1', status: 'CANCELLED', currentAttendees: 0, minAttendees: 1, maxAttendees: null, tags: [], images: [] });

      const result = await service.cancel('evt1');
      expect(result.status).toBe('CANCELLED');
    });
  });

  describe('updateAttendeeCount', () => {
    it('should auto-confirm when threshold reached', async () => {
      mockPrisma.event.update.mockResolvedValueOnce({
        id: 'evt1', status: 'PUBLISHED', currentAttendees: 5, minAttendees: 5,
      });
      mockPrisma.event.update.mockResolvedValueOnce({
        id: 'evt1', status: 'CONFIRMED', currentAttendees: 5, minAttendees: 5,
      });

      await service.updateAttendeeCount('evt1', 1);

      expect(mockNats.publish).toHaveBeenCalledWith(
        'event.confirmed',
        expect.objectContaining({ type: 'event.confirmed' }),
      );
    });

    it('should revert to published when below threshold', async () => {
      mockPrisma.event.update.mockResolvedValueOnce({
        id: 'evt1', status: 'CONFIRMED', currentAttendees: 3, minAttendees: 5,
      });
      mockPrisma.event.update.mockResolvedValueOnce({
        id: 'evt1', status: 'PUBLISHED',
      });

      await service.updateAttendeeCount('evt1', -1);
      expect(mockPrisma.event.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { status: 'PUBLISHED' } }),
      );
    });
  });
});
