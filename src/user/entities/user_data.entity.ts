import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

// create this during insert
@Entity()
export class UserDetailedData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  user_id: number;

  @OneToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column('text', { array: true, nullable: true })
  device_ids: string[];

  @Column({ nullable: true, unique: true })
  current_device_id: string;

  @Column('text', { array: true, nullable: true })
  social_apps_installed: string[];

  @Column({ nullable: true, default: null })
  last_social_apps_update_date: Date;

  @Column({ nullable: true, default: null })
  total_time_spent_cummulative_ms: number;

  @Column({ nullable: true, default: null })
  last_active_time: Date;

  @Column({ nullable: true, default: null })
  last_sesstion_start_time: Date;

  @Column({ nullable: true, default: null })
  session_seq: number;

  @UpdateDateColumn()
  update_datetime: Date;
}
