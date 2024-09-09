import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('constants')
export class Constant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  key: string;

  @Column({
    transformer: {
      from(value: string) {
        return JSON.parse(value);
      },
      to(value: string) {
        return JSON.stringify(value);
      },
    },
  })
  value: string;

  @CreateDateColumn()
  creation_datetime: Date;

  @UpdateDateColumn()
  update_datetime: Date;
}
