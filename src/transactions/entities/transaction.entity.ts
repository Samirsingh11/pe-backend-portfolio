import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { TransactionPlan } from '../../transaction_plans/entities/transaction_plan.entity';

@Entity('transaction')
export class Transaction {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'int4' })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: false, type: 'int4' })
  transaction_plan_id: number;

  @ManyToOne(() => TransactionPlan)
  @JoinColumn({ name: 'transaction_plan_id' })
  transaction_plan: TransactionPlan;

  @Column({ nullable: false })
  amount: number;

  //   @Column()
}
