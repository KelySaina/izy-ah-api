import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
  ) {}

  @Get()
  async health() {
    return {
      status: 'ok',
      uptime: process.uptime(),
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }

  @Get('ready')
  async ready(@Res() res: Response) {
    const checks: Record<string, string> = {};
    let healthy = true;

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = 'connected';
    } catch {
      checks.database = 'disconnected';
      healthy = false;
    }

    try {
      const conn = this.nats.getConnection();
      checks.nats = conn && !conn.isClosed() ? 'connected' : 'disconnected';
      if (checks.nats === 'disconnected') healthy = false;
    } catch {
      checks.nats = 'disconnected';
      healthy = false;
    }

    const status = healthy ? 'ok' : 'error';
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE).json({ status, ...checks });
  }

  @Get('live')
  live() {
    return { status: 'ok' };
  }
}
