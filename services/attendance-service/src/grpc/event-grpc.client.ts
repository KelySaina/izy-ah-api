import { Injectable, OnModuleInit } from '@nestjs/common';
import { ClientGrpc, Client, Transport } from '@nestjs/microservices';
import { join } from 'path';
import { Observable, lastValueFrom } from 'rxjs';

interface EventServiceGrpc {
  getEventDetails(data: { event_id: string }): Observable<EventDetailsResponse>;
}

export interface EventDetailsResponse {
  id: string;
  title: string;
  status: string;
  pricing_type: string;
  price: number;
  currency: string;
  min_attendees: number;
  max_attendees?: number;
  current_attendees: number;
  organizer_id: string;
  location_id: string;
}

@Injectable()
export class EventGrpcClient implements OnModuleInit {
  @Client({
    transport: Transport.GRPC,
    options: {
      package: 'event',
      protoPath: join(__dirname, '../../../../protos/event.proto'),
      url: process.env.EVENT_GRPC_URL || 'localhost:50052',
    },
  })
  private client!: ClientGrpc;

  private eventService!: EventServiceGrpc;

  onModuleInit() {
    this.eventService = this.client.getService<EventServiceGrpc>('EventService');
  }

  async getEventDetails(eventId: string): Promise<EventDetailsResponse> {
    return lastValueFrom(this.eventService.getEventDetails({ event_id: eventId }));
  }
}
