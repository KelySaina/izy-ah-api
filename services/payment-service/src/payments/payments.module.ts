import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsResolver, AttendancePaymentResolver } from './payments.resolver';
import { PaymentsConsumer } from './payments.consumer';
import { PricingCalculator } from './pricing.calculator';

@Module({
  providers: [PaymentsService, PaymentsResolver, AttendancePaymentResolver, PaymentsConsumer, PricingCalculator],
  exports: [PaymentsService, PricingCalculator],
})
export class PaymentsModule {}
