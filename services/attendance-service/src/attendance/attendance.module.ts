import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceResolver, EventAttendeesResolver, UserAttendanceResolver } from './attendance.resolver';
import { AttendanceConsumer } from './attendance.consumer';

@Module({
  providers: [AttendanceService, AttendanceResolver, EventAttendeesResolver, UserAttendanceResolver, AttendanceConsumer],
  exports: [AttendanceService],
})
export class AttendanceModule {}
