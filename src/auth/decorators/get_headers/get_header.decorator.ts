import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { FeatureVersionsCheckEnum } from '../version_check/enum/versions.enum';
import { HeadersKeyEnum } from '../../enums/auth.enum';

export const GetHeaderCustom = createParamDecorator(
  (key: HeadersKeyEnum | FeatureVersionsCheckEnum, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const value = request.headers[key];

    return value;
  },
);

export const GetHeaderCustomFunction = (
  key: HeadersKeyEnum | FeatureVersionsCheckEnum,
  ctx: ExecutionContext,
) => {
  const request = ctx.switchToHttp().getRequest();
  const value = request.headers[key];

  return value;
};
