import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';

@Entity()
export class GoldenTimeData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  pn_id: number;

  @ManyToOne(() => PhoneNumber)
  @JoinColumn({ name: 'pn_id' })
  pn: PhoneNumber;

  @Column({ nullable: true, default: null })
  count: number;

  @Column({ nullable: false })
  last_active: Date;

  @Column({ nullable: false })
  start_timestamp: Date;

  @Column({ nullable: false })
  end_timestamp: Date;

  @Column({ nullable: false })
  day_of_the_week: string;
}
