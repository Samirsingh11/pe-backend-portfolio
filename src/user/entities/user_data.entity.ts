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

@Entity()
export class UserDetailedData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  user_id: number;

  @OneToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: true, default: null })
  last_active_time: boolean;

  @Column('text', { array: true, nullable: true })
  device_ids: string[];

  @Column({ nullable: true })
  current_device_id: string;

  @Column('text', { array: true, nullable: true })
  social_apps_installed: string[];

  @UpdateDateColumn()
  update_datetime: Date;
}
