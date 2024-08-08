import { Inject, Injectable, forwardRef } from '@nestjs/common';
import { UserService } from '../user/user.service';
import { TokenInfo } from './interfaces/token_info.interface';
import { Role } from './decorators/roles/enum/role.enum';

@Injectable()
export class AuthService {
  constructor(
    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  async vaidateAdmin(user_name: string, password: string) {
    return 'abc';
  }

  async authRefresh(user_id: number, req: any) {
    const payload: TokenInfo = {
      user_id: user_id,
      creation_datetime: new Date(),
      role: Role.USER,
    };
    const tokens = await this.userService.getTokens(payload, req, undefined);
  }
}
