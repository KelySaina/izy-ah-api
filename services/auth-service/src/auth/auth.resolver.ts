import { Resolver, Mutation, Args } from '@nestjs/graphql';
import { AuthService } from './auth.service';
import { AuthPayload } from './models/auth-payload.model';

@Resolver()
export class AuthResolver {
  constructor(private readonly authService: AuthService) {}

  @Mutation(() => AuthPayload)
  async register(
    @Args('email') email: string,
    @Args('password') password: string,
    @Args('name') name: string,
  ): Promise<AuthPayload> {
    return this.authService.register(email, password, name) as any;
  }

  @Mutation(() => AuthPayload)
  async login(
    @Args('email') email: string,
    @Args('password') password: string,
  ): Promise<AuthPayload> {
    return this.authService.login(email, password) as any;
  }

  @Mutation(() => AuthPayload)
  async refreshToken(
    @Args('refreshToken') refreshToken: string,
  ): Promise<AuthPayload> {
    return this.authService.refreshToken(refreshToken) as any;
  }

  @Mutation(() => Boolean)
  async logout(
    @Args('refreshToken') refreshToken: string,
  ): Promise<boolean> {
    return this.authService.logout(refreshToken);
  }
}
