import {
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

@Entity('seen_questions')
export class SeenQuestions {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column('integer', {
    array: true,
    nullable: true,
    default: () => 'ARRAY[]::INTEGER[]',
  })
  seen?: number[];

  @Column({ nullable: false, type: 'int4' })
  user_id: number;

  @OneToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;
}
