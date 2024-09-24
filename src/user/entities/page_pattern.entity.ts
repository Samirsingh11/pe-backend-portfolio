import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';

// no use now
@Entity()
export class pagePatternData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, unique: true })
  pattern: string;

  @Column({ nullable: true, default: 0 })
  freq: number;

  @Column({ nullable: false })
  lastUpdatedAt: Date;
}
