import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { v4 as uuid } from 'uuid';

export interface PricingResult {
  amount: number;
  currency: string;
  pricingType: string;
}

@Injectable()
export class PricingCalculator {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  /**
   * Calculate the payment amount based on pricing type.
   *
   * FREE → 0
   * COTISATION → fixed price from event
   * PAF → depends on mode:
   *   - Fixed: organizer-set price per person
   *   - Dynamic split: totalCost / currentAttendees
   *   - Voluntary: user-chosen amount (min 0)
   */
  calculateAmount(
    pricingType: string,
    eventPrice: number | null,
    currency: string,
    currentAttendees: number,
    metadata?: Record<string, any>,
  ): PricingResult {
    switch (pricingType) {
      case 'FREE':
        return { amount: 0, currency, pricingType };

      case 'COTISATION':
        return {
          amount: eventPrice || 0,
          currency,
          pricingType,
        };

      case 'PAF': {
        const pafMode = metadata?.pafMode || 'FIXED';
        let amount: number;

        switch (pafMode) {
          case 'DYNAMIC_SPLIT': {
            const totalCost = metadata?.totalCost || eventPrice || 0;
            amount = currentAttendees > 0 ? totalCost / currentAttendees : totalCost;
            // Round to 2 decimal places
            amount = Math.round(amount * 100) / 100;
            break;
          }
          case 'VOLUNTARY':
            // Use user-provided amount or event suggestion
            amount = metadata?.userAmount ?? eventPrice ?? 0;
            break;
          case 'FIXED':
          default:
            amount = eventPrice || 0;
            break;
        }

        return { amount, currency, pricingType };
      }

      default:
        return { amount: 0, currency, pricingType };
    }
  }

  /**
   * Recalculate PAF dynamic split amounts when attendee count changes.
   * Publishes payment.amount.recalculated event.
   */
  async recalculateDynamicSplit(
    eventId: string,
    totalCost: number,
    currentAttendees: number,
    currency: string,
  ): Promise<number> {
    const newAmount = currentAttendees > 0
      ? Math.round((totalCost / currentAttendees) * 100) / 100
      : totalCost;

    await this.nats.publish('payment.amount.recalculated', {
      id: uuid(),
      type: 'payment.amount.recalculated',
      source: 'payment-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        eventId,
        newAmountPerPerson: newAmount,
        currentAttendees,
        totalCost,
        currency,
      },
    });

    return newAmount;
  }
}
