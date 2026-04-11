import { WebhooksService } from '../src/webhooks/webhooks.service';

describe('WebhooksService', () => {
  let service: WebhooksService;
  let mockPrisma: any;

  beforeEach(() => {
    mockPrisma = {
      webhook: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      webhookDelivery: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
    };
    service = new WebhooksService(mockPrisma);
  });

  describe('register', () => {
    it('should create webhook with generated secret', async () => {
      mockPrisma.webhook.create.mockResolvedValue({
        id: 'wh1', userId: 'usr1', url: 'https://example.com', events: ['event.created'],
      });

      const result = await service.register('usr1', 'https://example.com', ['event.created']);
      expect(mockPrisma.webhook.create).toHaveBeenCalled();
      expect(result.id).toBe('wh1');
    });
  });

  describe('delete', () => {
    it('should throw if webhook not found', async () => {
      mockPrisma.webhook.findFirst.mockResolvedValue(null);
      await expect(service.delete('wh1', 'usr1')).rejects.toThrow('not found');
    });

    it('should delete existing webhook', async () => {
      mockPrisma.webhook.findFirst.mockResolvedValue({ id: 'wh1', userId: 'usr1' });
      mockPrisma.webhook.delete.mockResolvedValue({});

      const result = await service.delete('wh1', 'usr1');
      expect(result).toBe(true);
    });
  });

  describe('circuit breaker', () => {
    it('should disable webhook after 10 failures', async () => {
      // Test the private method indirectly
      const webhook = { id: 'wh1', failureCount: 9 };
      mockPrisma.webhook.update.mockResolvedValueOnce({ ...webhook, failureCount: 10 });
      mockPrisma.webhook.update.mockResolvedValueOnce({ ...webhook, isActive: false });

      // Access private method for testing
      await (service as any).incrementFailureCount('wh1');

      expect(mockPrisma.webhook.update).toHaveBeenCalledTimes(2);
      expect(mockPrisma.webhook.update).toHaveBeenLastCalledWith(
        expect.objectContaining({ data: { isActive: false } }),
      );
    });
  });

  describe('findDeliveries', () => {
    it('should return paginated deliveries', async () => {
      mockPrisma.webhookDelivery.findMany.mockResolvedValue([
        { id: 'd1', eventType: 'event.created', success: true },
      ]);
      mockPrisma.webhookDelivery.count.mockResolvedValue(1);

      const result = await service.findDeliveries('wh1');
      expect(result.edges.length).toBe(1);
      expect(result.totalCount).toBe(1);
    });
  });
});
