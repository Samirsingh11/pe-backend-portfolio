import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { ColdObservable } from 'rxjs/internal/testing/ColdObservable';
import { RelationsStatusEnum } from '../enums/relations.enum';

@Entity()
@Index('relations_unq', ['user_1_id', 'user_2_id'], {
  unique: true,
})
export class Relation {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  user_1_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_1_id' })
  user_1: User;

  @Column({ nullable: false })
  user_2_id: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_2_id' })
  user_2: User;

  @Column({
    type: 'enum',
    enumName: 'relations_status_enum',
    enum: RelationsStatusEnum,
    nullable: false,
  })
  status: RelationsStatusEnum;

  @CreateDateColumn()
  creation_datetime: Date;
}
