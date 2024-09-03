import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Activity } from './activity.entity';
import { User } from '../../user/entities/user.entity';
import { ContactBook } from '../../contact_book/entities/contact_book.entity';
import { OptionTypeEnum } from '../enums/activity.enum';
import { selectedFromCategoryEnum } from '../../questions/questions.service';

@Entity()
@Index('activity_id_order', ['activity_id', 'order'], { unique: true })
export class ActivitiesOptions {
  @PrimaryGeneratedColumn('increment', { type: 'int4' })
  id: number;

  @Column({ nullable: false, type: 'int4' })
  activity_id: number;

  @ManyToOne(() => Activity)
  @JoinColumn({ name: 'activity_id' })
  activity: Activity;

  // option_type -> 4 bytes
  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: OptionTypeEnum,
    enumName: 'activies_option_type_enum',
  })
  option_type: OptionTypeEnum;

  @Column({ type: 'int4', nullable: false })
  order: number;

  @Column({ nullable: true, type: 'int4' })
  user_id: number;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: true, type: 'int4' })
  contact_id: number;

  @ManyToOne(() => ContactBook, { nullable: true })
  @JoinColumn({ name: 'contact_id' })
  contact: ContactBook;

  @Column({ type: 'bool', nullable: true, default: null })
  selected: boolean;

  // 1 - global
  // 2 -> special
  // 3 -> personalized
  // 4 -> random/new
  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: selectedFromCategoryEnum,
    enumName: 'selected_from_category_enum',
  })
  selected_from_type: selectedFromCategoryEnum;

  @Column({ nullable: true, default: null })
  key_category: string;

  @Column({ nullable: true, type: 'int4' })
  influencer_id: number;
}
