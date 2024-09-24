import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PhoneInviteData } from './phone_invite_data.entity';
import { NullNumberOrmHandler } from '../../utils/orm_transformers.util';

@Entity()
@Index('pn_code_unq', ['number', 'country_code'], {
  where: 'country_code is not null',
  unique: true,
})
@Index('pn_without_code_unq', ['number'], {
  where: 'country_code is null',
  unique: true,
})
export class PhoneNumber {
  @PrimaryGeneratedColumn('increment')
  id?: number;

  @Column({ nullable: false, type: 'int8', unique: false })
  number?: number;

  @Column({ nullable: true, default: null })
  country_code?: string;

  @Column({ nullable: true, default: null })
  not_valid?: boolean;

  @Column({ nullable: true, default: null })
  last_activity_fetch_time?: Date;

  @Column({ nullable: true, default: null })
  last_inbox_fetch_time?: Date;

  @Column({ nullable: true, default: null })
  last_delete_time?: Date;

  @Column({
    nullable: true,
    default: null,
    transformer: new NullNumberOrmHandler(),
  })
  invite_count?: number;

  @OneToMany(
    () => PhoneInviteData,
    (phoneInviteData) => phoneInviteData.phone_number_id,
  )
  data?: PhoneInviteData[];

  @CreateDateColumn()
  creation_datetime?: Date;

  @Column({ nullable: true, default: null })
  unseen_inbox_count?: number;

  @Column({
    type: 'int',
    nullable: true,
    default: () => 'gradient_numbers_generator_random()',
  })
  gradient_number?: number;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  total_special_permanent_picked?: any;
}
