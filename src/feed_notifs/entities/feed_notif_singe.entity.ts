import {
  Column,
  CreateDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';

@Entity()
export class FeedNotifSingle {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'varchar', length: 150 })
  text: string;

  @ManyToMany(() => User)
  @JoinTable()
  affiliated_users: User[];

  @CreateDateColumn()
  creation_datetime: Date;
}
