import {
  Column,
  CreateDateColumn,
  Entity,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { TransactionStatusEnum } from '../enums/transaction.enum';
import { Transaction } from './transaction.entity';

@Entity()
export class TransactionStatus {
  @PrimaryGeneratedColumn('increment')
  id: number;

  @Column({
    nullable: true,
    enumName: 'transaction_status_enum',
    type: 'enum',
  })
  transaction_status: TransactionStatusEnum;

  @Column({ nullable: false })
  transaction_id: number;

  @ManyToOne(() => Transaction)
  transaction: Transaction;

  @CreateDateColumn()
  creation_datetime: Date;
}
