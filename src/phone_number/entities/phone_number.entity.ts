import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity()
export class PhoneNumber {
  @PrimaryGeneratedColumn('increment')
  id?: number;

  @Column({ nullable: false, type: 'int8', unique: true })
  number?: number;

  @Column({ nullable: true, default: null })
  not_valid?: boolean;

  @Column({ nullable: true, default: null })
  last_activity_fetch_time?: Date;

  @CreateDateColumn()
  creation_datetime?: Date;
}
