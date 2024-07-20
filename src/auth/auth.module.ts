import { Module, forwardRef } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { UserModule } from '../user/user.module';
import { VerificaitonModule } from '../verificaiton/verificaiton.module';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { Constants } from './constants/jwt_constants.constant';
import { LocalStrategy } from './strategies/auth.local.strategy';
import { JwtStrategy } from './strategies/auth.jwt.strategy';
import { JwtRtStrategy } from './strategies/auth.jwt-rt.strategy';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';

@Module({
  imports: [
    forwardRef(() => UserModule),
    forwardRef(() => VerificaitonModule),
    forwardRef(() => CacheHelperModule),
    PassportModule,
    JwtModule.register({
      secret: Constants.jwt_secret,
      signOptions: { expiresIn: Constants.tokenExpiry },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, LocalStrategy, JwtStrategy, JwtRtStrategy],
})
export class AuthModule {}
