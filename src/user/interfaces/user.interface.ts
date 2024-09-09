import { PhaseOfLife } from '../../phase_of_life/entities/phase_of_life.entity';
import { RelationsStatusEnum } from '../../relations/enums/relations.enum';
import { GenderEnum } from '../enums/user.enum';

export interface UserTile {
  id: number;
  first_name?: string;
  last_name?: string;
  profile_pic?: string;
  subtitle: string | null;
  title?: string;
  initials?: string;
  photo_buff?: Uint8Array;
  number?: string;
  is_tick?: boolean;
  status?: RelationsStatusEnum;
  is_crossable: boolean;
  gradient_num: GradientNumberEnum;
  invite_type?: InviteTypeEnum;
  default_invite_link?: number;
}

enum GradientNumberEnum {
  Type1 = 1,
  Type2 = 2,
}

enum InviteTypeEnum {
  Type1 = 1,
  Type2 = 2,
  Type3 = 3,
}

export interface findOtherUserInterface {
  id: number;
  first_name: string;
  last_name?: string;
  gender?: GenderEnum;
  profile_pic?: string;
  num_of_friends?: number;
  num_of_flames?: number;
  curr_pol?: PhaseOfLife;
  gradient_num: number;
}
