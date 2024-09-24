import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';
import { QuestionCategory } from '../../questions/entities/questions_category.entity';
import { QuestionSubCategory } from '../../questions/entities/questions_sub_category.entity';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';
import { GradeStatusEnum } from '../../phase_of_life/enums/grade_status.enum';
import { GenderEnum } from '../enums/user.enum';

@Entity()
@Index(
  'user_preferred_categories_unq',
  [
    'for_pn_id',
    'from_grade',
    'from_gender',
    'main_category_id',
    'sub_category_id',
    'choses',
  ],
  { unique: true, where: 'sub_category_id is not null' },
)
@Index(
  'user_preferred_categories_sub_cat_null_unq',
  ['for_pn_id', 'from_grade', 'from_gender', 'main_category_id', 'choses'],
  { unique: true, where: 'sub_category_id is null' },
)
export class UserPreferredCategories {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  for_pn_id: number;

  @ManyToOne(() => PhoneNumber)
  @JoinColumn({ name: 'for_pn_id' })
  for_pn: PhoneNumber;

  @Column({ nullable: false })
  main_category_id: number;

  @ManyToOne(() => QuestionCategory)
  @JoinColumn({ name: 'main_category_id' })
  main_category: QuestionCategory;

  @Column({ nullable: true })
  sub_category_id: number;

  @ManyToOne(() => QuestionSubCategory)
  @JoinColumn({ name: 'sub_category_id' })
  sub_category: QuestionSubCategory;

  @Column({
    nullable: false,
    default: null,
    enum: GradeStatusEnum,
    enumName: 'grade_status_enum',
  })
  from_grade: GradeStatusEnum;

  @Column({
    nullable: false,
    default: null,
    enum: GenderEnum,
    enumName: 'gender_enum',
  })
  from_gender: GenderEnum;

  // institutions_list before getting on app

  @Column({ nullable: true, default: false })
  choses: boolean;

  @Column({ nullable: true })
  count: number;

  @Column({ nullable: false, default: null })
  score: number;

  @Column({ nullable: true, default: 0 })
  product_chances: number;

  @Column({ nullable: true, default: 0 })
  chances: number;

  @Column({ nullable: true, default: null })
  total_chances: number; // no use

  @Column({ nullable: true, default: null })
  total_picked: number; // for special user power calculation

  @Column({ nullable: true })
  reactivation_chance: number;

  @Column({ nullable: true, default: null })
  last_reactivation_chance: Date;

  @Column({ nullable: true, default: null })
  inactive: boolean;

  @Column({ nullable: true, default: null })
  last_choosen_time: Date;

  @UpdateDateColumn()
  update_datetime: Date;
}
