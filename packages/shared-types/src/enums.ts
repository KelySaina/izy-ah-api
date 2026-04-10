export enum EventType {
  CONCERT = 'CONCERT',
  MEETUP = 'MEETUP',
  WORKSHOP = 'WORKSHOP',
  PARTY = 'PARTY',
  CONFERENCE = 'CONFERENCE',
  SPORT = 'SPORT',
  FESTIVAL = 'FESTIVAL',
  OTHER = 'OTHER',
}

export enum EventStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  POSTPONED = 'POSTPONED',
  CONFIRMED = 'CONFIRMED',
}

export enum PricingType {
  FREE = 'FREE',
  COTISATION = 'COTISATION',
  PAF = 'PAF',
}

export enum LocationType {
  INDOOR = 'INDOOR',
  OUTDOOR = 'OUTDOOR',
  VIRTUAL = 'VIRTUAL',
  HYBRID = 'HYBRID',
}

export enum AttendanceStatus {
  REGISTERED = 'REGISTERED',
  CONFIRMED = 'CONFIRMED',
  WAITLISTED = 'WAITLISTED',
  CANCELLED = 'CANCELLED',
  ATTENDED = 'ATTENDED',
}

export enum PaymentStatus {
  PENDING = 'PENDING',
  PAID = 'PAID',
  FAILED = 'FAILED',
  REFUNDED = 'REFUNDED',
  NA = 'NA',
}

export enum UserRole {
  ADMIN = 'ADMIN',
  ORGANIZER = 'ORGANIZER',
  ATTENDEE = 'ATTENDEE',
  API_CONSUMER = 'API_CONSUMER',
}

export const API_SCOPES = [
  'events:read',
  'events:write',
  'locations:read',
  'locations:write',
  'attendance:read',
  'attendance:write',
  'webhooks:manage',
] as const;

export type ApiScope = (typeof API_SCOPES)[number];

export enum WebhookEventType {
  EVENT_CREATED = 'event.created',
  EVENT_UPDATED = 'event.updated',
  EVENT_PUBLISHED = 'event.published',
  EVENT_CANCELLED = 'event.cancelled',
  EVENT_CONFIRMED = 'event.confirmed',
  EVENT_COMPLETED = 'event.completed',
  ATTENDANCE_REGISTERED = 'attendance.registered',
  ATTENDANCE_CANCELLED = 'attendance.cancelled',
  ATTENDANCE_PROMOTED = 'attendance.promoted',
  ATTENDANCE_COUNT_CHANGED = 'attendance.count.changed',
  PAYMENT_COMPLETED = 'payment.completed',
  PAYMENT_REFUNDED = 'payment.refunded',
}

export enum SortDirection {
  ASC = 'ASC',
  DESC = 'DESC',
}

export enum EventSortField {
  START_DATE = 'START_DATE',
  CREATED_AT = 'CREATED_AT',
  TITLE = 'TITLE',
  CURRENT_ATTENDEES = 'CURRENT_ATTENDEES',
}
