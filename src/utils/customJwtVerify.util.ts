import { ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Constants } from '../auth/constants/jwt_constants.constant';
import { TokenInfo } from '../auth/interfaces/token_info.interface';

export const CustomJwtStrategyVerifier = (
  jwt: string,
  ignore_expiration = true,
  throw_error = true,
): TokenInfo => {
  const jwtService = new JwtService({
    secret: Constants.jwt_secret,
    signOptions: { expiresIn: Constants.tokenExpiry },
    verifyOptions: {
      ignoreExpiration: ignore_expiration,
    },
  });
  try {
    if (!jwtService.verify(jwt)) {
      if (!throw_error) return {};
      throw new ForbiddenException('You are logged out.');
    }
  } catch (e) {
    if (!throw_error) return {};
    throw new ForbiddenException('You are logged out.');
  }

  //   @ts-ignore
  return jwtService.decode(jwt);
};
