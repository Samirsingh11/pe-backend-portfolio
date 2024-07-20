import {
  Column,
  CreateDateColumn,
  Entity,
  Point,
  PrimaryColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { InstitutionTypeEnum } from '../enums/institution_type.enum';

@Entity()
export class Institution {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, type: 'varchar', length: 300, unique: true })
  name: string;

  @Column({ nullable: true, default: 0, type: 'int4' })
  number_of_members?: number;

  @Column({ nullable: true, default: null, type: 'varchar', length: 300 })
  county?: string;

  @Column({ nullable: true, default: null, type: 'varchar', length: 300 })
  city?: string;

  @Column({ nullable: true, default: true, type: 'bool' })
  waitlist_launch?: boolean;

  @Column({
    nullable: false,
    type: 'enum',
    enumName: 'institution_type_enum',
    enum: InstitutionTypeEnum,
  })
  type?: InstitutionTypeEnum;

  @Column({ nullable: true, default: null, type: 'bool' })
  not_verified?: boolean;

  @Column({
    type: 'geometry',
    spatialFeatureType: 'Point',
    srid: 4326,
    nullable: true,
  })
  coordinates?: Point;

  @CreateDateColumn()
  creation_datetime?: Date;
}
