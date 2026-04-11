import { AttendanceService } from '../src/attendance/attendance.service';

describe('AttendanceService', () => {
  let service: AttendanceService;
  let mockPrisma: any;
  let mockNats: any;

  beforeEach(() => {
    mockPrisma = {
      attendance: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      $transaction: jest.fn((fn) => fn(mockPrisma)),
    };
    mockNats = {
      publish: jest.fn().mockResolvedValue(undefined),
    };
    service = new AttendanceService(mockPrisma, mockNats);
  });

  describe('attendEvent', () => {
    it('should register when within capacity', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue(null);
      mockPrisma.attendance.count.mockResolvedValue(5);
      mockPrisma.attendance.create.mockResolvedValue({
        id: 'att1', eventId: 'evt1', userId: 'usr1', status: 'REGISTERED',
      });

      const result = await service.attendEvent('evt1', 'usr1', 10);
      expect(result.status).toBe('REGISTERED');
      expect(mockNats.publish).toHaveBeenCalledWith(
        'attendance.count.changed',
        expect.anything(),
      );
    });

    it('should waitlist when at capacity', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue(null);
      mockPrisma.attendance.count.mockResolvedValue(10);
      mockPrisma.attendance.aggregate.mockResolvedValue({ _max: { waitlistPosition: 2 } });
      mockPrisma.attendance.create.mockResolvedValue({
        id: 'att2', eventId: 'evt1', userId: 'usr2', status: 'WAITLISTED', waitlistPosition: 3,
      });

      const result = await service.attendEvent('evt1', 'usr2', 10);
      expect(result.status).toBe('WAITLISTED');
    });

    it('should throw if already attending', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue({
        id: 'att1', status: 'REGISTERED',
      });

      await expect(service.attendEvent('evt1', 'usr1', 10)).rejects.toThrow('Already registered');
    });

    it('should allow re-registering after cancellation', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue({
        id: 'att1', status: 'CANCELLED',
      });
      mockPrisma.attendance.count.mockResolvedValue(3);
      mockPrisma.attendance.update.mockResolvedValue({
        id: 'att1', eventId: 'evt1', userId: 'usr1', status: 'REGISTERED',
      });

      const result = await service.attendEvent('evt1', 'usr1', 10);
      expect(result.status).toBe('REGISTERED');
    });
  });

  describe('cancelAttendance', () => {
    it('should cancel and promote from waitlist', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue({
        id: 'att1', eventId: 'evt1', userId: 'usr1', status: 'REGISTERED',
      });
      mockPrisma.attendance.update.mockResolvedValue({});
      mockPrisma.attendance.count.mockResolvedValue(4);
      // promoteFromWaitlist
      mockPrisma.attendance.findFirst.mockResolvedValue({
        id: 'att2', eventId: 'evt1', userId: 'usr2', waitlistPosition: 1,
      });
      mockPrisma.attendance.findMany.mockResolvedValue([]);

      const result = await service.cancelAttendance('evt1', 'usr1');
      expect(result).toBe(true);
    });

    it('should throw for non-existent attendance', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue(null);
      await expect(service.cancelAttendance('evt1', 'usr1')).rejects.toThrow();
    });
  });

  describe('confirmPaidAttendance', () => {
    it('should confirm a registered attendance after payment', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue({
        id: 'att1', eventId: 'evt1', userId: 'usr1', status: 'REGISTERED',
      });
      mockPrisma.attendance.update.mockResolvedValue({});

      await service.confirmPaidAttendance('att1');
      expect(mockPrisma.attendance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ status: 'CONFIRMED' }),
        }),
      );
    });

    it('should not confirm non-REGISTERED attendance', async () => {
      mockPrisma.attendance.findUnique.mockResolvedValue({
        id: 'att1', status: 'CANCELLED',
      });

      await service.confirmPaidAttendance('att1');
      expect(mockPrisma.attendance.update).not.toHaveBeenCalled();
    });
  });
});
