import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PhoneNumber } from './phone_number.entity';

@Entity()
@Index('phone_number_total_picked_unq', ['phone_number_id', 'type'], {
  unique: true,
})
export class PhoneNumberTotalPicked {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  phone_number_id: number;

  @ManyToOne(() => PhoneNumber)
  @JoinColumn({ name: 'phone_number_id' })
  phone_number: PhoneNumber;

  @Column({ nullable: false, default: true })
  type: string;

  @Column({ nullable: false, default: 0 })
  total_picked: number;

  @Column({ nullable: false })
  last_updated_at: Date;
}
