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
@Index('user_notif_send', ['user_id', 'notif_name'], { unique: true })
export class UserNotificationSend {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: false })
  notif_name: string;

  @Column({ nullable: false, default: () => 'now()' })
  last_notif_send_time: Date;

  @Column({ nullable: true, default: 0 })
  user_app_activation: number;

  @Column({ nullable: true, default: 0 })
  user_tapped: number;

  // as of now only for reactivation notification
  @Column({ nullable: true, default: 0 })
  total_send: number;
}
