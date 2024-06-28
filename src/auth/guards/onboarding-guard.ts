import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';

@Injectable()
export class OnboardingGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    // @ts-ignore
    const user = request.user; // Assuming you attach user data to the request object during authentication

    return user && user['user']?.is_discovery_onboarded == true;
  }
}
