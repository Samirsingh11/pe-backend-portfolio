import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Request } from 'express';
import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { Constants } from '../constants/jwt_constants.constant';
import { TokenInfo } from '../interfaces/token_info.interface';
import { UserService } from 'src/user/user.service';
import { User } from 'src/user/entities/user.entity';
import { validate } from 'uuid';
import { AuthInfoInterface } from '../interfaces/jwt_response_interface';
import { CacheHelperService } from '../../cache_helper/cache_helper.service';
import { ERROR_MESSAGE } from '../../utils/error_message.util';

@Injectable()
export class JwtRtStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(private readonly userService: UserService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: Constants.jwt_refresh_secret,
      passReqToCallback: true,
    });
  }

  async validate(req: Request, payload: TokenInfo) {
    const refreshToken = req.get('authorization').replace('Bearer', '').trim();
    let user: AuthInfoInterface;
    try {
      user = await this.userService.getAuthInfo(payload.user_id);
    } catch (e) {
      // *
      throw new InternalServerErrorException(
        ERROR_MESSAGE.INTERNAL_SERVER_EXCEPTION,
      );
    }
    if (!user.r_token)
      throw new UnauthorizedException(ERROR_MESSAGE.access_denied);
    if (!payload.ts) {
      throw new UnauthorizedException(ERROR_MESSAGE.access_denied);
    }
    if (user.r_token !== payload.ts) {
      throw new UnauthorizedException(ERROR_MESSAGE.access_denied);
    }

    return {
      user_id: payload.user_id,
      role: payload.role,
      user: user,
    };
  }
}
