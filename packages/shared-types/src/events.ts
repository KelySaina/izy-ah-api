export interface DomainEvent<T = unknown> {
  id: string;
  type: string;
  source: string;
  timestamp: string;
  correlationId: string;
  data: T;
}

// ─── Event Service Events ───

export interface EventCreatedData {
  eventId: string;
  title: string;
  organizerId: string;
  locationId: string;
  startDate: string;
  pricingType: string;
}

export interface EventPublishedData {
  eventId: string;
  title: string;
  organizerId: string;
  isPublic: boolean;
  city?: string;
}

export interface EventCancelledData {
  eventId: string;
  title: string;
  organizerId: string;
  reason?: string;
}

export interface EventConfirmedData {
  eventId: string;
  title: string;
  organizerId: string;
  currentAttendees: number;
  minAttendees: number;
}

export interface EventCompletedData {
  eventId: string;
  title: string;
}

// ─── Attendance Service Events ───

export interface AttendanceRegisteredData {
  attendanceId: string;
  eventId: string;
  userId: string;
  currentAttendees: number;
  maxAttendees: number | null;
  pricingType: string;
}

export interface AttendanceCancelledData {
  attendanceId: string;
  eventId: string;
  userId: string;
}

export interface AttendanceCountChangedData {
  eventId: string;
  currentAttendees: number;
  previousAttendees: number;
  delta: number;
}

export interface AttendancePromotedData {
  attendanceId: string;
  eventId: string;
  userId: string;
}

export interface AttendanceWaitlistedData {
  attendanceId: string;
  eventId: string;
  userId: string;
  waitlistPosition: number;
}

// ─── Payment Service Events ───

export interface PaymentCompletedData {
  paymentId: string;
  attendanceId: string;
  eventId: string;
  userId: string;
  amount: number;
  currency: string;
}

export interface PaymentRefundedData {
  paymentId: string;
  attendanceId: string;
  eventId: string;
  userId: string;
  refundAmount: number;
}

// ─── NATS Subjects ───

export const NATS_SUBJECTS = {
  EVENT_CREATED: 'event.created',
  EVENT_UPDATED: 'event.updated',
  EVENT_PUBLISHED: 'event.published',
  EVENT_CANCELLED: 'event.cancelled',
  EVENT_CONFIRMED: 'event.confirmed',
  EVENT_COMPLETED: 'event.completed',
  EVENT_DELETED: 'event.deleted',
  ATTENDANCE_REGISTERED: 'attendance.registered',
  ATTENDANCE_CANCELLED: 'attendance.cancelled',
  ATTENDANCE_CONFIRMED: 'attendance.confirmed',
  ATTENDANCE_WAITLISTED: 'attendance.waitlisted',
  ATTENDANCE_PROMOTED: 'attendance.promoted',
  ATTENDANCE_COUNT_CHANGED: 'attendance.count.changed',
  PAYMENT_INITIATED: 'payment.initiated',
  PAYMENT_COMPLETED: 'payment.completed',
  PAYMENT_FAILED: 'payment.failed',
  PAYMENT_REFUNDED: 'payment.refunded',
  USER_REGISTERED: 'user.registered',
} as const;

// ─── NATS Streams ───

export const NATS_STREAMS = {
  EVENTS: { name: 'EVENTS', subjects: ['event.>'] },
  ATTENDANCE: { name: 'ATTENDANCE', subjects: ['attendance.>'] },
  PAYMENTS: { name: 'PAYMENTS', subjects: ['payment.>'] },
  USERS: { name: 'USERS', subjects: ['user.>'] },
} as const;
