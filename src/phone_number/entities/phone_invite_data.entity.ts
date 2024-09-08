import { ColdObservable } from 'rxjs/internal/testing/ColdObservable';
import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Institution } from '../../institution/entities/institution.entity';
import { PhoneNumber } from './phone_number.entity';

@Entity()
@Index('phone_invite_data_unq', ['institution_id', 'phone_number_id'], {
  unique: true,
})
export class PhoneInviteData {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ type: 'jsonb', nullable: true, default: {} })
  invite_from_data: Record<string, any>;

  @Column({ type: 'int4', nullable: true, default: null })
  drips_count: number;

  @Column({ nullable: false })
  institution_id: number;

  @Column({ nullable: false })
  phone_number_id: number;

  @ManyToOne(() => PhoneNumber)
  @JoinColumn({ name: 'phone_number_id' })
  phone_number: PhoneNumber;

  @ManyToOne(() => Institution)
  @JoinColumn({ name: 'institution_id' })
  institution: Institution;
}
