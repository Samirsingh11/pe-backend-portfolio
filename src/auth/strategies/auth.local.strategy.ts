import { Strategy } from 'passport-local';
import { PassportStrategy } from '@nestjs/passport';
import { BadRequestException, Injectable } from '@nestjs/common';
import { AuthService } from '../auth.service';

@Injectable()
export class LocalStrategy extends PassportStrategy(Strategy) {
  constructor(private authService: AuthService) {
    super({ usernameField: 'user_name', passReqToCallback: true });
  }

  async validate(req, username: string, password: string): Promise<any> {
    const user = await this.authService.vaidateAdmin(username, password);
    if (!user) {
      throw new BadRequestException('Incorrect email or password');
    }
    return user;
  }
}
