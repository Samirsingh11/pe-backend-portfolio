import {
  Column,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ExpiryPeriodTypeEnum, MainFeaturesEnum } from '../enums/features.enum';
import { ExpiryTypeEnum } from '../../transaction_plans/enum/transaction_plan.enum';

@Entity()
@Index(
  'feature_unq',
  ['feature_name', 'count', 'expiry_period', 'expiry_period_type'],
  { unique: true },
)
export class Feature {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'varchar', length: 50 })
  feature_name: string;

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

  @Column({
    nullable: true,
    default: null,
    type: 'enum',
    enum: MainFeaturesEnum,
    enumName: 'main_features_enum',
  })
  feature_category: MainFeaturesEnum;
}
