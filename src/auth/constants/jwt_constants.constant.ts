import { configService } from '../../utils/config_service.util';

export const Constants = {
  jwt_secret: configService.getValue('JWT_ACCESS_SECRET'),
  jwt_refresh_secret: configService.getValue('JWT_REFRESH_SECRET'),
  tokenExpiry: configService.getValue('ACCESS_YAP_TOKEN_EXPIRY'),
  refreshTokenExpiry: configService.getValue('REFRESH_YAP_TOKEN_EXPIRY'),
  salt_rounds: +configService.getValue('ACCESS_TOKEN_YAP_SALT_ROUNDS'),
};
