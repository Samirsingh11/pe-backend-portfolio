import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  QuestionsGenreTypeEnum,
  QuestionsTargetTypeEnum,
} from '../enums/questions.enum';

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

  @Column({ nullable: false, type: 'varchar', length: 60 })
  prompt?: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 50 })
  emoji?: string;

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

  @CreateDateColumn()
  creation_datetime?: Date;
}
