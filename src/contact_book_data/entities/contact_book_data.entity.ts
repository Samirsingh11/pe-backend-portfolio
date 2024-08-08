import { ColdObservable } from 'rxjs/internal/testing/ColdObservable';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { ContactBook } from '../../contact_book/entities/contact_book.entity';

@Index('contact_book_data_unq', ['contact_book_id', 'data', 'type'], {
  unique: true,
  where: 'data is not null',
})
@Index('contact_book_big_data_unq', ['contact_book_id', 'big_data', 'type'], {
  unique: true,
  where: 'big_data is not null',
})
@Entity()
export class ContactBookData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'int4' })
  contact_book_id: number;

  @ManyToOne(() => ContactBook, { nullable: false })
  @JoinColumn({ name: 'contact_book_id' })
  contact_book: ContactBook;

  @Column({ nullable: true, type: 'bigint' })
  data: number;

  @Column({ nullable: true, default: null })
  big_data: string;

  @Column({ nullable: false, type: 'int4' })
  type: number;

  @Column({ nullable: true, default: null })
  order: number;

  @Column({ nullable: true, default: null, type: 'bool' })
  inactive: boolean;
}
