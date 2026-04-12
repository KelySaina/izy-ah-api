import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PaymentsResolver, AttendancePaymentResolver } from './payments.resolver';
import { PaymentsConsumer } from './payments.consumer';
import { PricingCalculator } from './pricing.calculator';
import { GrpcClientModule } from '../grpc/grpc-client.module';

@Module({
  imports: [GrpcClientModule],
  providers: [PaymentsService, PaymentsResolver, AttendancePaymentResolver, PaymentsConsumer, PricingCalculator],
  exports: [PaymentsService, PricingCalculator],
})
export class PaymentsModule {}
