import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as jwt from 'jsonwebtoken';
import { readFileSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { NatsService } from '../nats/nats.service';
import { generateRefreshToken, hashToken } from '@eventhub/shared-utils';
import { NATS_SUBJECTS } from '@eventhub/shared-types';
import { v4 as uuid } from 'uuid';

@Injectable()
export class AuthService {
  private privateKey: string;
  private publicKey: string;
  private bcryptRounds: number;
  private loginAttempts = new Map<string, { count: number; firstAttempt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly nats: NatsService,
    private readonly config: ConfigService,
  ) {
    const privateKeyPath = this.config.get<string>('JWT_PRIVATE_KEY_PATH');
    const publicKeyPath = this.config.get<string>('JWT_PUBLIC_KEY_PATH');

    try {
      this.privateKey = readFileSync(privateKeyPath!, 'utf-8');
      this.publicKey = readFileSync(publicKeyPath!, 'utf-8');
    } catch {
      this.privateKey = this.config.get<string>('JWT_SECRET') || 'dev-secret-change-in-production';
      this.publicKey = this.privateKey;
    }

    this.bcryptRounds = parseInt(this.config.get<string>('BCRYPT_ROUNDS') || '12', 10);
  }

  async register(email: string, password: string, name: string) {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(password, this.bcryptRounds);

    const user = await this.prisma.user.create({
      data: { email, passwordHash, name },
    });

    const tokens = await this.generateTokens(user.id, user.role);

    this.nats.publish(NATS_SUBJECTS.USER_REGISTERED, {
      id: uuid(),
      type: 'user.registered',
      source: 'auth-service',
      timestamp: new Date().toISOString(),
      correlationId: uuid(),
      data: { userId: user.id, email: user.email, name: user.name },
    }).catch((err) => {
      console.error('Failed to publish user.registered event:', err.message);
    });

    return { ...tokens, user };
  }

  async login(email: string, password: string) {
    this.checkLoginRateLimit(email);

    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      this.recordLoginAttempt(email);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      this.recordLoginAttempt(email);
      throw new UnauthorizedException('Invalid credentials');
    }

    this.clearLoginAttempts(email);
    const tokens = await this.generateTokens(user.id, user.role);
    return { ...tokens, user };
  }

  private checkLoginRateLimit(email: string) {
    const key = email.toLowerCase();
    const record = this.loginAttempts.get(key);
    if (!record) return;

    const windowMs = 15 * 60 * 1000; // 15 minutes
    if (Date.now() - record.firstAttempt > windowMs) {
      this.loginAttempts.delete(key);
      return;
    }

    if (record.count >= 5) {
      throw new UnauthorizedException('Too many login attempts. Please try again later.');
    }
  }

  private recordLoginAttempt(email: string) {
    const key = email.toLowerCase();
    const record = this.loginAttempts.get(key);
    if (record) {
      record.count++;
    } else {
      this.loginAttempts.set(key, { count: 1, firstAttempt: Date.now() });
    }
  }

  private clearLoginAttempts(email: string) {
    this.loginAttempts.delete(email.toLowerCase());
  }

  async refreshToken(refreshTokenValue: string) {
    const tokenHash = hashToken(refreshTokenValue);
    const storedToken = await this.prisma.refreshToken.findFirst({
      where: { tokenHash, isRevoked: false },
      include: { user: true },
    });

    if (!storedToken || storedToken.expiresAt < new Date()) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    // Rotate: revoke old token
    await this.prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { isRevoked: true },
    });

    const tokens = await this.generateTokens(storedToken.user.id, storedToken.user.role);
    return { ...tokens, user: storedToken.user };
  }

  async logout(refreshTokenValue: string) {
    const tokenHash = hashToken(refreshTokenValue);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash },
      data: { isRevoked: true },
    });
    return true;
  }

  async verifyAccessToken(token: string): Promise<{ valid: boolean; userId: string; role: string }> {
    try {
      const decoded = jwt.verify(token, this.publicKey) as { sub: string; role: string };
      return { valid: true, userId: decoded.sub, role: decoded.role };
    } catch {
      return { valid: false, userId: '', role: '' };
    }
  }

  async getUserById(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  private async generateTokens(userId: string, role: string) {
    const accessToken = jwt.sign(
      { sub: userId, role },
      this.privateKey,
      { expiresIn: '15m', algorithm: this.publicKey === this.privateKey ? 'HS256' : 'RS256' },
    );

    const rawRefreshToken = generateRefreshToken();
    const tokenHash = hashToken(rawRefreshToken);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      },
    });

    return { accessToken, refreshToken: rawRefreshToken };
  }
}
