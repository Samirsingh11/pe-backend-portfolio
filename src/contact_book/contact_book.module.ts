import { Module } from '@nestjs/common';
import { ContactBookService } from './contact_book.service';
import { ContactBookController } from './contact_book.controller';

@Module({
  controllers: [ContactBookController],
  providers: [ContactBookService]
})
export class ContactBookModule {}
