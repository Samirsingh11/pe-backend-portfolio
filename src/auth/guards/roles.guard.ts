import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '../decorators/roles/enum/role.enum';
import { ROLES_KEY } from '../decorators/roles/roles.decorator';
import { VERSION_CHECK_KEY } from '../decorators/version_check/version_check.decorator';
import {
  GetHeaderCustom,
  GetHeaderCustomFunction,
} from '../decorators/get_headers/get_header.decorator';
import { FeatureVersionsCheckEnum } from '../decorators/version_check/enum/versions.enum';
import { IS_SKIP_AUTH_KEY } from '../decorators/skip_auth/skip_auth.decorator';
import { configService } from '../../utils/config_service.util';
import { HeadersKeyEnum } from '../enums/auth.enum';
import { VersionChecker } from '../../utils/version_checker.util';
import { jwtDecode } from 'jwt-decode';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const requireVersionCheck = this.reflector.getAllAndOverride<
      FeatureVersionsCheckEnum[]
    >(VERSION_CHECK_KEY, [context.getHandler(), context.getClass()]);

    if (configService.getValue('ENV') == 'prod') {
      console.log(context.getHandler(), context.getClass());
    }

    const req = context.switchToHttp().getRequest();
    const version_number = GetHeaderCustomFunction(
      HeadersKeyEnum.AppVersion,
      context,
    );

    // * Version Checks
    let result: boolean;
    if (
      requireVersionCheck &&
      requireVersionCheck.length !== 0 &&
      version_number
    ) {
      for (let i = 0; i < requireVersionCheck.length; i++) {
        const check = requireVersionCheck[i];
        req.headers[check] = VersionChecker(version_number, check);
      }
    }

    if (!requiredRoles) {
      return true;
    }
    const token = req.headers.authorization.substring(7);
    let User = {
      username: '',
      user_id: '',
      role: [],
    };
    let user: typeof User = jwtDecode(token);

    return requiredRoles.some((role) => user.role?.includes(role));
  }
}
