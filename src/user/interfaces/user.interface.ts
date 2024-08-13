import { RelationsStatusEnum } from '../../relations/enums/relations.enum';

export interface userTile {
  id: number;
  first_name?: string;
  last_name?: string;
  profile_pic?: string;
  subtitle?: string | null;
  title?: string;
  initials?: string;
  photo_buff?: Uint8Array;
  number?: string;
  is_tick?: boolean;
  status?: RelationsStatusEnum;
  is_crossable: boolean;
  gradient_num: number;
}
