import { PricingCalculator } from '../src/payments/pricing.calculator';

describe('PricingCalculator', () => {
  let calculator: PricingCalculator;

  beforeEach(() => {
    const mockPrisma = {} as any;
    const mockNats = { publish: jest.fn() } as any;
    calculator = new PricingCalculator(mockPrisma, mockNats);
  });

  describe('calculateAmount', () => {
    it('should return 0 for FREE pricing', () => {
      const result = calculator.calculateAmount('FREE', null, 'EUR', 10);
      expect(result.amount).toBe(0);
      expect(result.pricingType).toBe('FREE');
    });

    it('should return fixed price for COTISATION', () => {
      const result = calculator.calculateAmount('COTISATION', 15.50, 'EUR', 10);
      expect(result.amount).toBe(15.50);
      expect(result.currency).toBe('EUR');
    });

    it('should return fixed price for PAF FIXED mode', () => {
      const result = calculator.calculateAmount('PAF', 5.00, 'EUR', 10, { pafMode: 'FIXED' });
      expect(result.amount).toBe(5.00);
    });

    it('should calculate dynamic split for PAF DYNAMIC_SPLIT', () => {
      const result = calculator.calculateAmount('PAF', null, 'EUR', 4, {
        pafMode: 'DYNAMIC_SPLIT',
        totalCost: 100,
      });
      expect(result.amount).toBe(25.00);
    });

    it('should handle dynamic split with odd division', () => {
      const result = calculator.calculateAmount('PAF', null, 'EUR', 3, {
        pafMode: 'DYNAMIC_SPLIT',
        totalCost: 100,
      });
      expect(result.amount).toBe(33.33);
    });

    it('should handle dynamic split with 0 attendees', () => {
      const result = calculator.calculateAmount('PAF', null, 'EUR', 0, {
        pafMode: 'DYNAMIC_SPLIT',
        totalCost: 100,
      });
      expect(result.amount).toBe(100);
    });

    it('should use user amount for PAF VOLUNTARY', () => {
      const result = calculator.calculateAmount('PAF', 5.00, 'EUR', 10, {
        pafMode: 'VOLUNTARY',
        userAmount: 10,
      });
      expect(result.amount).toBe(10);
    });

    it('should fallback to event price for PAF VOLUNTARY without user amount', () => {
      const result = calculator.calculateAmount('PAF', 5.00, 'EUR', 10, {
        pafMode: 'VOLUNTARY',
      });
      expect(result.amount).toBe(5.00);
    });

    it('should default to 0 for unknown pricing type', () => {
      const result = calculator.calculateAmount('UNKNOWN', 10, 'EUR', 5);
      expect(result.amount).toBe(0);
    });
  });

  describe('recalculateDynamicSplit', () => {
    it('should publish recalculation event', async () => {
      const mockNats = { publish: jest.fn() } as any;
      const calc = new PricingCalculator({} as any, mockNats);
      const newAmount = await calc.recalculateDynamicSplit('evt1', 100, 4, 'EUR');

      expect(newAmount).toBe(25);
      expect(mockNats.publish).toHaveBeenCalledWith(
        'payment.amount.recalculated',
        expect.objectContaining({
          type: 'payment.amount.recalculated',
          data: expect.objectContaining({
            eventId: 'evt1',
            newAmountPerPerson: 25,
          }),
        }),
      );
    });
  });
});
