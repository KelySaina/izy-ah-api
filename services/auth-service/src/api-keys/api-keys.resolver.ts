import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { ApiKeysService } from './api-keys.service';
import { ApiKey, ApiKeyWithSecret } from './models/api-key.model';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver()
export class ApiKeysResolver {
  constructor(private readonly apiKeysService: ApiKeysService) {}

  @Query(() => [ApiKey])
  @UseGuards(JwtAuthGuard)
  async myApiKeys(@CurrentUser() user: { userId: string }): Promise<ApiKey[]> {
    const keys = await this.apiKeysService.findByUserId(user.userId);
    return keys.map((k) => ({
      ...k,
      prefix: k.keyPrefix,
    })) as unknown as ApiKey[];
  }

  @Mutation(() => ApiKeyWithSecret)
  @UseGuards(JwtAuthGuard)
  async createApiKey(
    @CurrentUser() user: { userId: string },
    @Args('name') name: string,
    @Args('scopes', { type: () => [String] }) scopes: string[],
    @Args('expiresInDays', { type: () => Int, nullable: true }) expiresInDays?: number,
  ): Promise<ApiKeyWithSecret> {
    return this.apiKeysService.createApiKey(user.userId, name, scopes, expiresInDays) as any;
  }

  @Mutation(() => Boolean)
  @UseGuards(JwtAuthGuard)
  async revokeApiKey(
    @CurrentUser() user: { userId: string },
    @Args('id') id: string,
  ): Promise<boolean> {
    return this.apiKeysService.revokeApiKey(user.userId, id);
  }
}
