import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// ─── Auth DTOs ───

export class RegisterDto {
  @ApiProperty({ example: 'john@example.com' })
  email: string;

  @ApiProperty({ example: 'StrongP@ss1' })
  password: string;

  @ApiProperty({ example: 'John Doe' })
  name: string;
}

export class LoginDto {
  @ApiProperty({ example: 'john@example.com' })
  email: string;

  @ApiProperty({ example: 'StrongP@ss1' })
  password: string;
}

export class RefreshTokenDto {
  @ApiProperty({ example: 'eyJhbGciOiJSUzI1NiIs...' })
  refreshToken: string;
}

export class LogoutDto {
  @ApiProperty({ example: 'eyJhbGciOiJSUzI1NiIs...' })
  refreshToken: string;
}

export class AuthPayloadResponse {
  @ApiProperty({ example: 'eyJhbGciOiJSUzI1NiIs...' })
  accessToken: string;

  @ApiProperty({ example: 'eyJhbGciOiJSUzI1NiIs...' })
  refreshToken: string;

  @ApiProperty({
    example: { id: 'uuid', email: 'john@example.com', name: 'John Doe', role: 'ATTENDEE' },
  })
  user: any;
}

export class UserResponse {
  @ApiProperty({ example: 'a1b2c3d4-uuid' })
  id: string;

  @ApiProperty({ example: 'john@example.com' })
  email: string;

  @ApiProperty({ example: 'John Doe' })
  name: string;

  @ApiProperty({ example: 'ATTENDEE', enum: ['ADMIN', 'ORGANIZER', 'ATTENDEE', 'API_CONSUMER'] })
  role: string;
}

// ─── API Keys DTOs ───

export class CreateApiKeyDto {
  @ApiProperty({ example: 'My App Key' })
  name: string;

  @ApiProperty({ example: ['events:read', 'locations:read'], type: [String] })
  scopes: string[];

  @ApiPropertyOptional({ example: 90 })
  expiresInDays?: number;
}

export class ApiKeyResponse {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() prefix: string;
  @ApiProperty({ type: [String] }) scopes: string[];
  @ApiProperty() isActive: boolean;
  @ApiPropertyOptional() expiresAt?: string;
  @ApiPropertyOptional() lastUsedAt?: string;
  @ApiProperty() createdAt: string;
}

export class ApiKeyWithSecretResponse {
  @ApiProperty() apiKey: ApiKeyResponse;
  @ApiProperty({ example: 'eh_a1b2c3d4...' }) secret: string;
}
