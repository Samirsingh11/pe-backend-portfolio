import {
  Column,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import {
  ProductTypeEnum,
  TransactionTypeEnum,
} from '../../transactions/enums/transaction.enum';
import { ExpiryTypeEnum } from '../enum/transaction_plan.enum';
import { Feature } from '../../features/entities/feature.entity';
import { ExpiryPeriodTypeEnum } from '../../features/enums/features.enum';

@Entity()
export class TransactionPlan {
  @PrimaryGeneratedColumn('identity')
  id: number;

  @Column({ nullable: false, type: 'varchar', length: 100 })
  product_name: string;

  @Column({ nullable: true, default: null })
  title_img: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 200 })
  desc: string;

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

  @Column({
    nullable: true,
    default: null,
    enum: ExpiryTypeEnum,
    type: 'enum',
    enumName: 'expiry_type_enum',
  })
  transaction_expiry_type: ExpiryTypeEnum;

  @ManyToMany(() => Feature)
  @JoinTable()
  products: Feature[];

  @Column({ nullable: false })
  main_feature_id: number;

  @ManyToOne(() => Feature)
  @JoinColumn({ name: 'main_feature_id' })
  main_feature: Feature;

  @Column({ nullable: true, default: null })
  count: number;

  @Column({ nullable: true, default: null })
  expiry_period: number;

  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: ExpiryPeriodTypeEnum,
    enumName: 'expiry_period_type_enum',
  })
  expiry_period_type: ExpiryPeriodTypeEnum;

  @Column('int', { array: true, nullable: false, default: [] })
  price: number[];

  @Column({ nullable: true, default: null })
  show_discount: boolean;

  @Column({
    type: 'timestamptz',
    nullable: true,
    default: () => 'CURRENT_TIMESTAMP',
  })
  last_price_update: Date;

  @Column({ nullable: true, default: null })
  inactive: boolean;

  @Column({ nullable: true, default: null })
  creation_datetime: Date;

  @Column('varchar', { array: true, nullable: false, default: [] })
  paypal_plans: string[];

  @Column({ nullable: true, default: null, type: 'varchar', length: 100 })
  paypal_plan_id: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 50 })
  apple_product_id: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 50 })
  third_party_resource_id: string;

  @Column({ nullable: true, default: null })
  prefix_price_text: string;

  @Column({ nullable: true, default: null })
  suffic_price_text: string;
}
