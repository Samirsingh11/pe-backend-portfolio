import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  ActivtiesActionTypeEnum,
  OptionTypeEnum,
} from '../enums/activity.enum';
import { Question } from '../../questions/entities/question.entity';
import { User } from '../../user/entities/user.entity';
import { ActivitiesOptions } from './activities_options.entity';

@Entity()
export class Activity {
  // Id -> 4 bytes
  @PrimaryGeneratedColumn('increment')
  id: number;

  // nm_revealed -> 1 byte
  @Column({ nullable: true, default: null, type: 'bool' })
  name_revealed: boolean;

  // hint_revealed -> 1 byte
  @Column({ nullable: true, default: null, type: 'bool' })
  hint_revealed: boolean;

  // Action -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: ActivtiesActionTypeEnum,
    enumName: 'activities_action_enum',
  })
  action: ActivtiesActionTypeEnum;

  @Column({ nullable: true, default: null })
  options_recreated: number;

  // shuffle_count -> 4 bytes
  @Column({ nullable: true, default: null, type: 'int4' })
  shuffle_count: number;

  // is_seen -> 1 byte
  @Column({ nullable: true, default: true, type: 'bool' })
  has_not_seen: boolean;

  // is_anon -> 1 byte
  @Column({ nullable: true, default: null, type: 'bool' })
  is_anon: boolean;

  // selection_time -> 8 bytes
  @Column({ nullable: true, default: null, type: 'timestamptz' })
  selection_time: Date;

  // create_time -> 8 bytes
  @CreateDateColumn()
  creation_datetime: Date;

  @CreateDateColumn()
  last_option_recreated_time: Date;

  // updt_time -> 8 bytes
  @Column({ nullable: true, default: null, type: 'timestamptz' })
  product_use_time: Date;

  // Question -> 4 byte
  @Column({ nullable: false, type: 'int4' })
  question_id: number;

  @ManyToOne(() => Question, { nullable: false })
  @JoinColumn({ name: 'question_id' })
  question: Question;

  @OneToMany(
    () => ActivitiesOptions,
    (activitiesOptions) => activitiesOptions.activity,
  )
  options: any[];

  // Attempter -> 4 bytes
  @Column({ nullable: true, default: null, type: 'int4' })
  attempter_user_id: number;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'attempter_user_id' })
  attempter_user: User;

  @Column({ nullable: true, default: null })
  invite_revealed: boolean;

  @Column({ nullable: true, default: null })
  send_directly: boolean;
}
