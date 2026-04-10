import { Resolver, Query, ResolveReference } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { User } from './models/user.model';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Resolver(() => User)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => User)
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: { userId: string }): Promise<User> {
    const found = await this.usersService.findById(user.userId);
    if (!found) throw new Error('User not found');
    return found as unknown as User;
  }

  @ResolveReference()
  async resolveReference(reference: { __typename: string; id: string }): Promise<User | null> {
    const user = await this.usersService.findById(reference.id);
    return user as unknown as User | null;
  }
}
