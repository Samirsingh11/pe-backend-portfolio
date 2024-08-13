import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';

@Entity()
@Index('link_data', ['from_pn', 'to_pn'], { unique: true })
export class LinksData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false })
  from_pn_id: number;

  @ManyToOne(() => PhoneNumber, { nullable: false })
  @JoinColumn({ name: 'from_pn_id' })
  from_pn: PhoneNumber;

  @Column({ nullable: false })
  to_pn_id: number;

  @ManyToOne(() => PhoneNumber, { nullable: false })
  @JoinColumn({ name: 'to_pn' })
  to_pn: PhoneNumber;

  @Column({ nullable: false })
  link: string;

  @Column({ nullable: false })
  img_add: string;
}
