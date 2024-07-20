import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { Feature } from '../../features/entities/feature.entity';
import { Question } from '../../questions/entities/question.entity';
import { ExpiryTypeEnum } from '../../transaction_plans/enum/transaction_plan.enum';

@Entity()
@Index('upr_user_to_product', ['user_id', 'feature_id', 'product_expiry_type'])
export class UserProductRelation {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'int4' })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: false, type: 'int4' })
  feature_id: number;

  @ManyToOne(() => Feature)
  @JoinColumn({ name: 'feature_id' })
  feature: Feature;

  @Column({ nullable: true, default: null, type: 'time with time zone' })
  expiry_time: Date;

  @Column({ nullable: true, default: 0 })
  count: number;

  @Column({ nullable: true, default: null })
  product_expiry_type: ExpiryTypeEnum;

  @Column({ nullable: true, default: null })
  target_user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'target_user_id' })
  targetUser: User;

  @Column({ nullable: true, default: null })
  question_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'question_id' })
  question: Question;

  @Column({ nullable: true, default: null })
  inactive: boolean;

  @CreateDateColumn()
  creation_datetime: Date;
}
