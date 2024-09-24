import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';
import { QuestionCategory } from './questions_category.entity';
import { QuestionSubCategory } from './questions_sub_category.entity';

@Entity()
@Index(
  'u2u_data_unq',
  ['user_1_id', 'to_pn_id', 'question_category_id', 'question_subcategory_id'],
  { unique: true, where: 'question_subcategory_id is not null' },
)
@Index(
  'u2u_data_unq_question_subcategory_id_null',
  ['user_1_id', 'to_pn_id', 'question_category_id'],
  { unique: true, where: 'question_subcategory_id is  null' },
)
export class User2UserData {
  @PrimaryGeneratedColumn('increment')
  id: Number;

  @Column({ nullable: false })
  user_1_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_1_id' })
  user_1: User;

  @Column({ nullable: false })
  to_pn_id: number;

  @ManyToOne(() => PhoneNumber)
  @JoinColumn({ name: 'to_pn_id' })
  to_pn: PhoneNumber;

  //   @Column({ nullable: true })
  //   question_type: string;

  //   @Column({ nullable: true })
  //   question_subtype: string;

  @Column({ nullable: false })
  question_category_id: number;

  @ManyToOne(() => QuestionCategory)
  @JoinColumn({ name: 'question_category_id' })
  question_category: QuestionCategory;

  @Column({ nullable: true })
  question_subcategory_id: number;

  @ManyToOne(() => QuestionSubCategory)
  @JoinColumn({ name: 'question_subcategory_id' })
  question_subcategory: QuestionSubCategory;

  @Column({ nullable: true, default: null })
  count: number;

  @Column({ nullable: true, default: null })
  score: number;

  @Column({ nullable: true, default: 0 })
  chances: number;

  @Column({ nullable: true })
  reactivation_chance: number;

  @Column({ nullable: true, default: null })
  last_reactivation_chance: Date;

  @Column({ nullable: true, default: null })
  shared: boolean;

  @UpdateDateColumn()
  update_datetime: Date;

  @Column({ nullable: true, default: null })
  inactive: boolean;

  @Column({ nullable: true, default: null })
  last_choosen_time: Date;
}
