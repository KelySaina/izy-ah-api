import { PaymentsService } from '../src/payments/payments.service';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let mockPrisma: any;
  let mockNats: any;

  beforeEach(() => {
    mockPrisma = {
      payment: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
      },
    };
    mockNats = { publish: jest.fn().mockResolvedValue(undefined) };
    service = new PaymentsService(mockPrisma, mockNats);
  });

  describe('initiatePayment', () => {
    it('should create a pending payment', async () => {
      mockPrisma.payment.create.mockResolvedValue({
        id: 'pay1', attendanceId: 'att1', eventId: 'evt1', userId: 'usr1',
        amount: 10.00, currency: 'EUR', status: 'PENDING', pricingType: 'COTISATION',
        refundAmount: null,
      });

      const result = await service.initiatePayment('att1', 'evt1', 'usr1', 10.00, 'EUR', 'COTISATION');
      expect(result.status).toBe('PENDING');
      expect(mockNats.publish).toHaveBeenCalledWith('payment.initiated', expect.anything());
    });
  });

  describe('confirmPayment', () => {
    it('should confirm a pending payment', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue({ id: 'pay1', status: 'PENDING' });
      mockPrisma.payment.update.mockResolvedValue({
        id: 'pay1', status: 'PAID', amount: 10.00, refundAmount: null,
        attendanceId: 'att1', eventId: 'evt1', userId: 'usr1', currency: 'EUR',
      });

      const result = await service.confirmPayment('pay1', 'provider_ref_123');
      expect(result.status).toBe('PAID');
    });

    it('should reject confirming a non-pending payment', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue({ id: 'pay1', status: 'PAID' });
      await expect(service.confirmPayment('pay1', 'ref')).rejects.toThrow('not pending');
    });
  });

  describe('requestRefund', () => {
    it('should refund a paid payment', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue({ id: 'pay1', status: 'PAID', amount: 10.00 });
      mockPrisma.payment.update.mockResolvedValue({
        id: 'pay1', status: 'REFUNDED', amount: 10.00, refundAmount: 10.00,
        attendanceId: 'att1', eventId: 'evt1', userId: 'usr1',
      });

      const result = await service.requestRefund('pay1', 'Changed mind');
      expect(result.status).toBe('REFUNDED');
    });

    it('should reject refunding a non-paid payment', async () => {
      mockPrisma.payment.findUnique.mockResolvedValue({ id: 'pay1', status: 'PENDING' });
      await expect(service.requestRefund('pay1')).rejects.toThrow('must be paid');
    });
  });

  describe('findByAttendanceId', () => {
    it('should return payment for attendance', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue({
        id: 'pay1', amount: 5.00, refundAmount: null,
      });

      const result = await service.findByAttendanceId('att1');
      expect(result).not.toBeNull();
      expect(result!.amount).toBe(5);
    });

    it('should return null if no payment', async () => {
      mockPrisma.payment.findFirst.mockResolvedValue(null);
      const result = await service.findByAttendanceId('att1');
      expect(result).toBeNull();
    });
  });
});
