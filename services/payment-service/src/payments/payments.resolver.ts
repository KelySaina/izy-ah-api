import { Resolver, Query, Mutation, Args, Int, ResolveReference, ResolveField, Parent } from '@nestjs/graphql';
import { UseInterceptors } from '@nestjs/common';
import { Payment } from './models/payment.model';
import { PaymentConnection } from './models/payment-connection.model';
import { AttendancePaymentExtension } from './models/attendance-extension.model';
import { PaymentsService } from './payments.service';
import { CurrentUser } from '../auth/current-user.decorator';
import { IdempotencyInterceptor } from '@eventhub/shared-utils';

@Resolver(() => Payment)
export class PaymentsResolver {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Query(() => PaymentConnection)
  async myPayments(
    @Args('first', { type: () => Int, defaultValue: 20 }) first?: number,
    @Args('after', { nullable: true }) after?: string,
    @CurrentUser() user?: { userId: string },
  ): Promise<PaymentConnection> {
    const userId = user?.userId || 'placeholder-user-id';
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
  ): Promise<Payment> {
    const eventId = 'placeholder-event-id';
    const userId = 'placeholder-user-id';
    const amount = 0;
    const currency = 'EUR';
    const pricingType = 'FREE';
    return this.paymentsService.initiatePayment(
      attendanceId, eventId, userId, amount, currency, pricingType, paymentProvider,
    ) as any;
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
