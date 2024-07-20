import {
  Collection,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { GradeStatusEnum } from '../enums/grade_status.enum';
import { Institution } from '../../institution/entities/institution.entity';
import { User } from '../../user/entities/user.entity';

@Index('user_pol_unq', ['user_id', 'institution_id', 'grade_status'], {
  unique: true,
})
@Entity()
export class PhaseOfLife {
  @PrimaryGeneratedColumn('increment')
  id?: number;

  @Column({
    nullable: false,
    type: 'enum',
    enumName: 'grade_status_enum_new',
    enum: GradeStatusEnum,
  })
  grade_status?: GradeStatusEnum;

  @Column({ nullable: false, type: 'int4' })
  institution_id?: number;

  @ManyToOne(() => Institution)
  @JoinColumn({ name: 'institution_id' })
  institution?: Institution;

  @Column({ nullable: true, type: 'int4' })
  user_id?: number;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @CreateDateColumn()
  creation_datetime?: Date;
}
