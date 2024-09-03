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
import { QuestionSubCategory } from '../../questions/entities/questions_sub_category.entity';
import { QuestionCategory } from '../../questions/entities/questions_category.entity';

@Entity()
@Index(
  'skip_to_attempt_data_unq',
  ['user_id', 'main_category_id', 'sub_category_id', 'date_of_the_week'],
  { unique: true },
)
export class SkipToAttemptData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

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

  @Column({ nullable: false })
  count: number;

  @UpdateDateColumn()
  update_datetime: Date;

  @Column({ nullable: false })
  date_of_the_week: string;
}
