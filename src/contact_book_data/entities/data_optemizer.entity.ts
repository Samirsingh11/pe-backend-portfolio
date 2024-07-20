import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity()
export class DataOptemizer {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({ nullable: false, unique: true, type: 'varchar' })
  data: string;
}
