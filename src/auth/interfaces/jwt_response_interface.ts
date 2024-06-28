import { User } from '../../user/entities/user.entity';
import { Role } from '../decorators/roles/enum/role.enum';

export interface AuthInfoInterface {
  is_banned?: boolean;
  is_deactivated?: boolean;
  deactivation_dt?: Date;
  a_token?: string;
  r_token?: string;
}

export interface jwtResponseInterface {
  user_id: number;
  role: Role;
  user: AuthInfoInterface;
}
