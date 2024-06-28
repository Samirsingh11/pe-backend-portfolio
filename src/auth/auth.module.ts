import { Module, forwardRef } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UserModule } from '../user/user.module';
import { VerificaitonModule } from '../verificaiton/verificaiton.module';

@Module({
  imports: [forwardRef(() => UserModule), forwardRef(() => VerificaitonModule)],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
