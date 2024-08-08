import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { TransactionPlan } from '../../transaction_plans/entities/transaction_plan.entity';
import {
  AppleEventFinalTypes,
  AppleMainNotificationEnum,
  AppleSubtypeNotification,
  ProductTypeEnum,
  TransactionStatusEnum,
  TransactionTypeEnum,
} from '../enums/transaction.enum';
import { ExpiryPeriodTypeEnum } from '../../features/enums/features.enum';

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

  @Column({
    nullable: true,
    default: null,
    type: 'varchar',
    length: 200,
    unique: true,
  })
  gateway_ref_id: string;

  @ManyToOne(() => TransactionPlan)
  @JoinColumn({ name: 'transaction_plan_id' })
  transaction_plan: TransactionPlan;

  @Column({
    nullable: true,
    default: TransactionStatusEnum.CREATED,
    enum: TransactionStatusEnum,
    enumName: 'transaction_status_enum',
    type: 'enum',
  })
  transaction_status: TransactionStatusEnum;

  @Column({ nullable: false, type: 'decimal' })
  amount: number;

  @Column({ nullable: true, type: 'decimal' })
  discounted_amt: number;

  @Column({ nullable: true, default: null })
  count: number;

  @Column({ nullable: true, default: null })
  expiry_period: number;

  @Column({
    nullable: true,
    default: null,
    enum: ExpiryPeriodTypeEnum,
    enumName: 'expiry_period_type_enum',
    type: 'enum',
  })
  expiry_period_type: ExpiryPeriodTypeEnum;

  @Column({
    nullable: true,
    default: TransactionTypeEnum.subscription,
    type: 'enum',
    enumName: 'transaction_type_enum',
    enum: TransactionTypeEnum,
  })
  transaction_type: TransactionTypeEnum;

  @Column({
    nullable: true,
    default: ProductTypeEnum.planTransaction,
    type: 'enum',
    enumName: 'product_type_enum',
    enum: ProductTypeEnum,
  })
  product_type: ProductTypeEnum;

  @Column({ nullable: true, default: null })
  invoice: string;

  @Column({ nullable: true, default: null })
  subscription_end_time: Date;

  // @Column({ nullable: true, default: null })
  // subscription_last_renew_time: Date;

  @Column({ nullable: true, default: null })
  transaction_success_time: Date;

  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: AppleMainNotificationEnum,
    enumName: 'apple_main_notification_enum',
  })
  apple_event_type: AppleMainNotificationEnum;

  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: AppleSubtypeNotification,
    enumName: 'apple_subtype_notification',
  })
  apple_sub_event_type: AppleSubtypeNotification;

  @Column({ nullable: true, default: null })
  creation_datetime: Date;
}
