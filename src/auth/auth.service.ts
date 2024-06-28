import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { UserService } from '../user/user.service';

@Injectable()
export class AuthService {
  constructor(
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  async vaidateAdmin(user_name: string, password: string) {
    return 'abc';
  }
}
