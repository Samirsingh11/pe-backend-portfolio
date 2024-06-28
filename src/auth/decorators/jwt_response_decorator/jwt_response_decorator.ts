import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { jwtResponseInterface } from '../../interfaces/jwt_response_interface';

export const JwtProcessed = createParamDecorator(
  (data: any, ctx: ExecutionContext): jwtResponseInterface => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);
