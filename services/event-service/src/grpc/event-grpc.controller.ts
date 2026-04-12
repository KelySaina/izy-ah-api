import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { EventsService } from '../events/events.service';

@Controller()
export class EventGrpcController {
  constructor(private readonly eventsService: EventsService) {}

  @GrpcMethod('EventService', 'GetEventDetails')
  async getEventDetails(data: any) {
    const eventId = data?.eventId || data?.event_id || '';
    const event = await this.eventsService.findById(eventId);
    if (!event) {
      return {
        id: '',
        title: '',
        status: '',
        pricingType: '',
        price: 0,
        currency: '',
        minAttendees: 0,
        maxAttendees: null,
        currentAttendees: 0,
        organizerId: '',
        locationId: '',
      };
    }

    return {
      id: event.id,
      title: event.title,
      status: event.status,
      pricingType: event.pricingType,
      price: event.price ? Number(event.price) : 0,
      currency: event.currency,
      minAttendees: event.minAttendees,
      maxAttendees: event.maxAttendees ?? undefined,
      currentAttendees: event.currentAttendees,
      organizerId: event.organizerId,
      locationId: event.locationId,
    };
  }
}
