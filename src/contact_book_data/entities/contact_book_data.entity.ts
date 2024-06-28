import { ColdObservable } from "rxjs/internal/testing/ColdObservable";
import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { ContactBook } from "../../contact_book/entities/contact_book.entity";

@Entity()
export class ContactBookData {
    @PrimaryGeneratedColumn('increment')
    id: number

    @Column({ nullable: false, type: 'int4' })
    contact_book_id: number

    @ManyToOne(() => ContactBook, { nullable: false })
    @JoinColumn({ name: 'contact_book_id' })
    contact_book: ContactBook

    @Column({ nullable: false, type: 'int4' })
    data: number

    @Column({ nullable: false, type: 'int4' })
    type: number

    @Column({ nullable: true, default: null })
    order: number

    @Column({ nullable: true, default: null, type: 'bool' })
    inactive: boolean
}