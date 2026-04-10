import { Module } from '@nestjs/common';
import { GrpcController } from './grpc.controller';
import { AuthModule } from '../auth/auth.module';
import { ApiKeysModule } from '../api-keys/api-keys.module';

@Module({
  imports: [AuthModule, ApiKeysModule],
  controllers: [GrpcController],
})
export class GrpcModule {}
