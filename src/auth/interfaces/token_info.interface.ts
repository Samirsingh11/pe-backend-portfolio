import { Role } from '../decorators/roles/enum/role.enum';

export interface TokenInfo {
  user_id?: number;
  role?: Role;
  creation_datetime?: Date;
  ts?: string;
}
