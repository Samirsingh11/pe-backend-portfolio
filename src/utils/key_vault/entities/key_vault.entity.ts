import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../../user/entities/user.entity';

@Entity()
@Index('key_vault_ref_unq', ['ref_id', 'quad'], {
  unique: true,
  where: 'ref_id is not null',
})
@Index('key_vault_user_unq', ['user_id', 'quad'], {
  unique: true,
  where: 'user_id is not null',
})
export class KeyVault {
  @PrimaryGeneratedColumn('increment')
  id?: number;

  @Column({ nullable: true, default: null })
  ref_id?: string;

  @Column({ nullable: true, default: null })
  user_id?: number;

  @Column({ nullable: true, default: null })
  key?: string;

  @Column({ nullable: true, default: null })
  key_enc?: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ nullable: false })
  quad?: number;

  @CreateDateColumn()
  creation_datetime?: Date;
}
