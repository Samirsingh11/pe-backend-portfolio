import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  JsonContains,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entities/user.entity';
import { PhoneNumber } from '../../phone_number/entities/phone_number.entity';
import { ContactBookData } from '../../contact_book_data/entities/contact_book_data.entity';

@Index('contact_book_unq', ['user_id', 'phone_number_id'], {
  unique: true,
})
@Entity()
export class ContactBook {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'int4' })
  user_id: number;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ nullable: false, type: 'int4' })
  phone_number_id: number;

  @ManyToOne(() => PhoneNumber, { nullable: false })
  @JoinColumn({ name: 'phone_number_id' })
  phone_number: PhoneNumber;

  @OneToMany(
    () => ContactBookData,
    (contactBookData) => contactBookData.contact_book,
  )
  data?: ContactBookData[];

  @CreateDateColumn()
  creation_datetime: Date;

  @Column({ nullable: true, default: null })
  invite_time: Date;

  @Column({ nullable: true, default: null })
  inactive_time: Date;
}
