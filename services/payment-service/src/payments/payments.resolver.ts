import { Resolver, Query, Mutation, Args, Int, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseInterceptors } from '@nestjs/common';
import { Payment } from './models/payment.model';
import { PaymentConnection } from './models/payment-connection.model';
import { AttendancePaymentExtension } from './models/attendance-extension.model';
import { PaymentsService } from './payments.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { IdempotencyInterceptor } from '@eventhub/shared-utils';
import { EventGrpcClient } from '../grpc/event-grpc.client';

@Resolver(() => Payment)
export class PaymentsResolver {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly eventGrpcClient: EventGrpcClient,
  ) {}

  @Query(() => PaymentConnection)
  async myPayments(
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<PaymentConnection> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');
    return this.paymentsService.findByUserIdPaginated(userId, first, after) as any;
  }

  @Query(() => Payment, { nullable: true })
  async payment(@Args('id') id: string): Promise<Payment | null> {
    return this.paymentsService.findById(id) as any;
  }

  @Mutation(() => Payment)
  @UseInterceptors(IdempotencyInterceptor)
  async initiatePayment(
    @Args('attendanceId') attendanceId: string,
    @Args('paymentProvider', { nullable: true }) paymentProvider?: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<Payment> {
    const userId = user?.userId;
    if (!userId) throw new Error('Authentication required');

    // Check if a payment already exists (auto-created via NATS for paid events)
    const existing = await this.paymentsService.findByAttendanceId(attendanceId);
    if (existing) {
      // Return existing payment — the client can then confirm it
      return existing as any;
    }

    // For paid events, payments are auto-created via NATS when attending.
    // If no payment exists yet, it means the event is FREE or NATS hasn't processed yet.
    throw new Error('No pending payment found for this attendance. Payments are auto-created when registering for paid events.');
  }

  @Mutation(() => Payment)
  async confirmPayment(
    @Args('paymentId') paymentId: string,
    @Args('providerRef') providerRef: string,
  ): Promise<Payment> {
    return this.paymentsService.confirmPayment(paymentId, providerRef) as any;
  }

  @Mutation(() => Payment)
  async requestRefund(
    @Args('paymentId') paymentId: string,
    @Args('reason', { nullable: true }) reason?: string,
  ): Promise<Payment> {
    return this.paymentsService.requestRefund(paymentId, reason) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return this.paymentsService.findById(reference.id);
  }
}

@Resolver(() => AttendancePaymentExtension)
export class AttendancePaymentResolver {
  constructor(private readonly paymentsService: PaymentsService) {}

  @ResolveField(() => Payment, { nullable: true })
  async payment(@Parent() attendance: AttendancePaymentExtension): Promise<Payment | null> {
    return this.paymentsService.findByAttendanceId(attendance.id) as any;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }) {
    return { __typename: 'Attendance', id: reference.id };
  }
}
