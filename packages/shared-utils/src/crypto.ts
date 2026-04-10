import { randomBytes, createHash, createHmac } from 'crypto';

export function generateApiKey(): { raw: string; hash: string; prefix: string } {
  const raw = `ehk_${randomBytes(32).toString('hex')}`;
  const prefix = raw.substring(0, 8);
  const hash = createHash('sha256').update(raw).digest('hex');
  return { raw, hash, prefix };
}

export function hashApiKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

export function generateRefreshToken(): string {
  return randomBytes(48).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function signWebhookPayload(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('hex');
}
