import { Module } from '@nestjs/common';
import { EventsService } from './events.service';
import { EventsResolver, UserEventsResolver } from './events.resolver';
import { EventsConsumer } from './events.consumer';
import { RecurrenceModule } from '../recurrence/recurrence.module';

@Module({
  imports: [RecurrenceModule],
  providers: [EventsService, EventsResolver, UserEventsResolver, EventsConsumer],
  exports: [EventsService],
})
export class EventsModule {}
