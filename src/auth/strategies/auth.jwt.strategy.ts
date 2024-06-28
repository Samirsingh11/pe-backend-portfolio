import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import {
  UnauthorizedException,
  Injectable,
  BadRequestException,
  ForbiddenException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { TokenInfo } from '../interfaces/token_info.interface';
import { Constants } from '../constants/jwt_constants.constant';
import { Request } from 'express';
import { UserService } from '../../user/user.service';
import { LoggerFactory, LoggerFactoryIoCAnchor } from '../../../lib';
import { CacheHelperService } from '../../cache_helper/cache_helper.service';
import { configService } from '../../utils/config_service.util';
import { AuthInfoInterface } from '../interfaces/jwt_response_interface';
import { Role } from '../decorators/roles/enum/role.enum';
import { DateTime } from 'luxon';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly userService: UserService,
    @Inject(LoggerFactoryIoCAnchor) private loggerFactory: LoggerFactory,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: Constants.jwt_secret,
      passReqToCallback: true,
    });
  }
  private logger = this.loggerFactory.generate({
    issuerFilename: __filename,
  });

  async validate(req: Request, payload: TokenInfo) {
    let os_um_id_temp;
    const accessToken = req.headers.authorization.replace('Bearer', '').trim();
    if (configService.getValue('ENV') === 'dev') {
      console.log({ accessToken });
    }
    let user: AuthInfoInterface;
    let os_insti_id;

    if (payload.role === Role.USER) {
      const user = await this.userService.getAuthInfo(payload.user_id);

      // if not user fetch from db

      if (!user) {
        throw new ForbiddenException('You are logged out.');
      }

      if (user.is_banned) {
        throw new ForbiddenException(
          'Email us at contact@example.invalid if you have any concerns',
        );
      }
      if (user.is_deactivated) {
        throw new ForbiddenException(
          'You have deactivated your account. Please login to activate it.',
        );
      }

      // if (user.os_insti_id) {
      //   const check_invite = OS_INVITE_ENABLED[user.os_insti_id];
      //   if (check_invite) {
      //     if (!authInfo?.have_invited_all) {
      //       user.os_insti_id = '';
      //     }
      //   }
      // }
      if (
        payload.creation_datetime &&
        -DateTime.fromISO(
          new Date(payload.creation_datetime).toISOString(),
        ).diffNow(['second']).seconds <= 5
      ) {
        return {
          user_id: payload.user_id,
          role: payload.role,
          user: user,
        };
      }
      if (!user.a_token) {
        delete user['in_app_cache'];

        throw new ForbiddenException('You are logged out.');
      }

      if (!payload.ts) {
        throw new ForbiddenException('You are logged out.');
      }

      if (payload.ts !== user.a_token) {
        throw new ForbiddenException('You are logged out.');
      }
    } else if (payload.role === Role.ADMIN) {
      let val = await this.cacheHelperService.redisFetch(
        payload.user_id.toString(),
      );
      if (!val) {
        throw new BadRequestException('Invalid request');
      }
    }

    return {
      user_id: payload.user_id,
      role: payload.role,
      user: user,
    };
  }
}
