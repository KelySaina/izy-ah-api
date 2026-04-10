import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { EventsService } from '../events/events.service';

@Controller()
export class EventGrpcController {
  constructor(private readonly eventsService: EventsService) {}

  @GrpcMethod('EventService', 'GetEventDetails')
  async getEventDetails(data: { event_id: string }) {
    const event = await this.eventsService.findById(data.event_id);
    if (!event) {
      return {
        id: '',
        title: '',
        status: '',
        pricing_type: '',
        price: 0,
        currency: '',
        min_attendees: 0,
        max_attendees: null,
        current_attendees: 0,
        organizer_id: '',
        location_id: '',
      };
    }

    return {
      id: event.id,
      title: event.title,
      status: event.status,
      pricing_type: event.pricingType,
      price: event.price ? Number(event.price) : 0,
      currency: event.currency,
      min_attendees: event.minAttendees,
      max_attendees: event.maxAttendees ?? undefined,
      current_attendees: event.currentAttendees,
      organizer_id: event.organizerId,
      location_id: event.locationId,
    };
  }
}
