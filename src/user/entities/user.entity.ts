import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';
import { PhaseOfLife } from '../../phase_of_life/entities/phase_of_life.entity';
import {
  NullBoolToFalseOrmHandler,
  NullNumberOrmHandler,
} from '../../utils/orm_transformers.util';
import { location } from '../../location/entities/location.entity';
import { Exclude } from 'class-transformer';
import { GenderEnum } from '../enums/user.enum';

@Entity('user_master')
export class User {
  // id (int) -> 4 bytes
  @PrimaryGeneratedColumn('increment', { type: 'int4' })
  id: number;

  // first_ name (VARCHAR(30)) -> 31 bytes
  @Column({ type: 'varchar', nullable: true, default: null, length: 30 })
  first_name?: string;

  // last_ name (VARCHAR(30)) -> 31 bytes
  @Column({ type: 'varchar', nullable: true, default: null, length: 30 })
  last_name?: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 20 })
  snap_id?: string;

  // first_name_change_count (int4) -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  first_name_change_count?: number;

  // last_name_change_count (int4) -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  last_name_change_count?: number;

  // Gender (int4)  -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
  })
  gender?: GenderEnum;

  // gender_change_count -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  gender_change_count?: number;

  // profile_pic -> varchat(100) -> 100bytes
  @Column({ nullable: true, default: null, type: 'varchar', length: 100 })
  profile_pic?: string;

  // dob (init 4) -> 5 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
  })
  yob?: number;

  // dob_count (init 4) -> 5 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  dob_count?: number;

  // num_of_friends (int 4) -> 5 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  num_of_friends?: number;

  // num_of_coins -> 5 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  num_of_coins?: number;

  // number_of_flames -> 5 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  num_of_flames?: number;

  // will_resume_at -> 8 bytes
  @Column({ nullable: true, default: null, type: 'timestamptz' })
  next_polls_in?: Date;

  // access_token -> varchar(40)
  @Column({ nullable: true, default: null, type: 'varchar', length: 40 })
  access_token?: string;

  // referesh_token -> varchar(40)
  @Column({ nullable: true, default: null, type: 'varchar', length: 40 })
  refresh_token?: string;

  // phone_number_id (int4) -> 4 bytes
  @Column({
    type: 'int4',
    nullable: false,
    unique: true,
  })
  phone_number_id?: number;

  @OneToOne(() => PhoneNumber, { nullable: false })
  @JoinColumn({ name: 'phone_number_id' })
  phone_number?: PhoneNumber;

  @Column({ nullable: true, default: null, select: false })
  prev_attached_number_id?: number;

  // has_seen_onboarding_screen -> 1 byte

  @Column({
    nullable: true,
    default: true,
    type: 'bool',
  })
  has_not_seen_onboarding_screen?: boolean;

  // loc_id -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
  })
  loc_id?: number;

  @OneToOne(() => location, { nullable: true })
  @JoinColumn({ name: 'loc_id' })
  location: location;

  // is_banned -> 1 byte
  @Column({ nullable: true, default: null, type: 'bool' })
  is_banned?: boolean;

  // is_deactivated -> 1 byte
  @Column({ nullable: true, default: null, type: 'bool' })
  is_deactivated?: boolean;

  // deactivatation_time -> 8 bytes
  @Column({ nullable: true, default: null, type: 'timestamptz' })
  deactivation_time?: Date;

  // pending_payments -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'int4',
    transformer: new NullNumberOrmHandler(),
  })
  pending_payments?: number;

  // curr_pol -> 4 bytes

  @Column({
    nullable: true,
    type: 'int4',
  })
  curr_pol_id?: number;

  @OneToOne(() => PhaseOfLife, { nullable: true })
  @JoinColumn({ name: 'curr_pol_id' })
  curr_pol?: PhaseOfLife;

  @Column({ nullable: true, default: null })
  hide_top_yaps: boolean;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  insti_change_count: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  grade_change_count: number;

  @Column({ nullable: true, default: null, type: 'varchar', length: 10 })
  app_version?: string;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  invite_count: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  share_count: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  share_count_inbox: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  user_flows: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  question_flow: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  share_count_yaps: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  free_send_yap_directly_count: number;

  @Column({ nullable: true, default: null })
  is_demo_acc: boolean;

  @Column({ nullable: true, default: null })
  for_app_review: boolean;

  @Column({ nullable: true, default: null })
  from_waitlist: boolean;

  @Column({ nullable: true, default: null, select: false })
  delete_token: string;

  // create_datetime -> 8 bytes
  @CreateDateColumn()
  creation_datetime?: Date;

  @Column({ nullable: true, default: null })
  joining_notificaton_sent_on: Date;

  @Column({ select: false, transformer: new NullNumberOrmHandler() })
  gradient_num?: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  invite_hint_revealed_count: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  pending_yaps_count: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  pending_friend_requests: number;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  not_revealed_inboxes: number;

  @Column({ nullable: true, default: null })
  last_activity_batch_time: Date;

  @Column({ nullable: true, default: null })
  last_went_to_send_directly_yap_time: Date;

  @Column({ nullable: true, default: null })
  total_from_our_id_yap_sent: number;

  @Column({ nullable: true, default: null })
  curr_session_activity_skip_count: number;

  @Column({ nullable: true, default: null })
  last_reactivation_notification: Date;

  @Column({ nullable: true, default: null })
  last_our_user_drip_send_time: Date;

  @Column({ nullable: true, default: null })
  total_our_user_drip_count: number;
}
