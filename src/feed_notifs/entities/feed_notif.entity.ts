import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { FeedNotifSingle } from './feed_notif_singe.entity';

@Entity()
export class FeedNotif {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: true, default: null })
  user_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: false })
  feed_notif_single_id: number;

  @ManyToOne(() => FeedNotifSingle)
  @JoinColumn({ name: 'feed_notif_single_id' })
  feed_notif_single: FeedNotifSingle;

  @CreateDateColumn()
  creation_datetime: Date;
}
