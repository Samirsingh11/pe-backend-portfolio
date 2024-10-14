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

export const findUserSelect = {
  id: true,
  first_name: true,
  snap_id: true,
  creation_datetime: true,
  curr_pol: {
    id: true,
    grade_status: true,
    institution: {
      id: true,
      type: true,
      name: true,
      waitlist_launch: true,
    },
  },
  deactivation_time: true,
  hide_top_yaps: true,
  yob: true,
  user_flows: true,
  dob_count: true,
  free_send_yap_directly_count: true,
  first_name_change_count: true,
  invite_count: true,
  grade_change_count: true,
  insti_change_count: true,
  gender: true,
  gender_change_count: true,
  has_not_seen_onboarding_screen: true,
  is_banned: true,
  is_deactivated: true,
  last_name: true,
  share_count: true,
  share_count_inbox: true,
  share_count_yaps: true,
  last_name_change_count: true,
  num_of_coins: true,
  num_of_flames: true,
  num_of_friends: true,
  pending_payments: true,
  next_polls_in: true,
  phone_number: {
    id: true,
    number: true,
    gradient_number: true,
  },
  profile_pic: true,
};

export const findUserRelation = {
  phone_number: true,
  curr_pol: {
    institution: true,
  },
};
