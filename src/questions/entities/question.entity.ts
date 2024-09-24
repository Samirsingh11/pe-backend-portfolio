import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  QuestionsGenreTypeEnum,
  QuestionsTargetTypeEnum,
} from '../enums/questions.enum';
import { QuestionCategory } from './questions_category.entity';
import { QuestionSubCategory } from './questions_sub_category.entity';

@Entity()
export class Question {
  @PrimaryGeneratedColumn('increment')
  id?: number;

  @Column({
    nullable: true,
    default: null,
    type: 'varchar',
    length: 100,
  })
  image_url?: string;

  @Column({ nullable: false, type: 'varchar', length: 60, unique: true })
  prompt?: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 50 })
  emoji?: string;
  getProductQuestion;
  @Column({
    nullable: false,
    enum: QuestionsTargetTypeEnum,
    enumName: 'questions_target_type',
    type: 'enum',
  })
  target?: QuestionsTargetTypeEnum;

  @Column({
    nullable: false,
    enum: QuestionsGenreTypeEnum,
    enumName: 'questions_genre_type',
    type: 'enum',
  })
  genre?: QuestionsGenreTypeEnum;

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

  @CreateDateColumn()
  creation_datetime?: Date;
}
