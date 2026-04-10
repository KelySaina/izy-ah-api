import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { NATS_SUBJECTS } from '@eventhub/shared-types';
import { v4 as uuid } from 'uuid';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  async initiatePayment(attendanceId: string, eventId: string, userId: string, amount: number, currency: string, pricingType: string, paymentProvider?: string) {
    const payment = await this.prisma.payment.create({
      data: {
        attendanceId,
        eventId,
        userId,
        amount,
        currency,
        pricingType: pricingType as any,
        status: 'PENDING',
        paymentProvider,
      },
    });

    await this.nats.publish(NATS_SUBJECTS.PAYMENT_INITIATED, {
      id: uuid(),
      type: NATS_SUBJECTS.PAYMENT_INITIATED,
      source: 'payment-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { paymentId: payment.id, attendanceId, eventId, userId, amount, currency },
    });

    return { ...payment, amount: Number(payment.amount), refundAmount: payment.refundAmount ? Number(payment.refundAmount) : null };
  }

  async confirmPayment(paymentId: string, providerRef: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'PENDING') throw new BadRequestException('Payment is not pending');

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: { status: 'PAID', providerRef, paidAt: new Date() },
    });

    await this.nats.publish(NATS_SUBJECTS.PAYMENT_COMPLETED, {
      id: uuid(),
      type: NATS_SUBJECTS.PAYMENT_COMPLETED,
      source: 'payment-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        paymentId: updated.id,
        attendanceId: updated.attendanceId,
        eventId: updated.eventId,
        userId: updated.userId,
        amount: Number(updated.amount),
        currency: updated.currency,
      },
    });

    return { ...updated, amount: Number(updated.amount), refundAmount: updated.refundAmount ? Number(updated.refundAmount) : null };
  }

  async requestRefund(paymentId: string, reason?: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id: paymentId } });
    if (!payment) throw new NotFoundException('Payment not found');
    if (payment.status !== 'PAID') throw new BadRequestException('Payment must be paid to refund');

    const updated = await this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        status: 'REFUNDED',
        refundAmount: payment.amount,
        refundReason: reason,
        refundedAt: new Date(),
      },
    });

    await this.nats.publish(NATS_SUBJECTS.PAYMENT_REFUNDED, {
      id: uuid(),
      type: NATS_SUBJECTS.PAYMENT_REFUNDED,
      source: 'payment-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: {
        paymentId: updated.id,
        attendanceId: updated.attendanceId,
        eventId: updated.eventId,
        userId: updated.userId,
        refundAmount: Number(updated.refundAmount),
      },
    });

    return { ...updated, amount: Number(updated.amount), refundAmount: Number(updated.refundAmount) };
  }

  async findById(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) return null;
    return { ...payment, amount: Number(payment.amount), refundAmount: payment.refundAmount ? Number(payment.refundAmount) : null };
  }

  async findByUserId(userId: string, first = 20) {
    const payments = await this.prisma.payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: first,
    });
    return payments.map((p) => ({
      ...p,
      amount: Number(p.amount),
      refundAmount: p.refundAmount ? Number(p.refundAmount) : null,
    }));
  }

  async findByUserIdPaginated(userId: string, first = 20, after?: string) {
    const where: any = { userId };
    const [items, totalCount] = await Promise.all([
      this.prisma.payment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: first,
      }),
      this.prisma.payment.count({ where }),
    ]);

    return {
      edges: items.map((p) => ({
        node: { ...p, amount: Number(p.amount), refundAmount: p.refundAmount ? Number(p.refundAmount) : null },
        cursor: Buffer.from(p.id).toString('base64'),
      })),
      pageInfo: {
        hasNextPage: items.length === first,
        hasPreviousPage: false,
        startCursor: items.length > 0 ? Buffer.from(items[0].id).toString('base64') : null,
        endCursor: items.length > 0 ? Buffer.from(items[items.length - 1].id).toString('base64') : null,
      },
      totalCount,
    };
  }

  async findByAttendanceId(attendanceId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { attendanceId },
      orderBy: { createdAt: 'desc' },
    });
    if (!payment) return null;
    return { ...payment, amount: Number(payment.amount), refundAmount: payment.refundAmount ? Number(payment.refundAmount) : null };
  }
}
