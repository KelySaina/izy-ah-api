import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { AuthService } from '../auth/auth.service';
import { ApiKeysService } from '../api-keys/api-keys.service';

@Controller()
export class GrpcController {
  constructor(
    private readonly authService: AuthService,
    private readonly apiKeysService: ApiKeysService,
  ) {}

  @GrpcMethod('AuthService', 'VerifyToken')
  async verifyToken(data: { token: string }) {
    return this.authService.verifyAccessToken(data.token);
  }

  @GrpcMethod('AuthService', 'VerifyApiKey')
  async verifyApiKey(data: { api_key: string }) {
    const apiKey = await this.apiKeysService.verifyApiKey(data.api_key);
    if (!apiKey) {
      return { valid: false, user_id: '', scopes: [] };
    }
    return {
      valid: true,
      user_id: apiKey.userId,
      scopes: apiKey.scopes,
    };
  }

  @GrpcMethod('AuthService', 'GetUser')
  async getUser(data: { user_id: string }) {
    const user = await this.authService.getUserById(data.user_id);
    if (!user) return { id: '', email: '', name: '', role: '' };
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };
  }
}
