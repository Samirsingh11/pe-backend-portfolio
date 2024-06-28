import { Module } from '@nestjs/common';
import { ContactBookDataService } from './contact_book_data.service';
import { ContactBookDataController } from './contact_book_data.controller';

@Module({
  controllers: [ContactBookDataController],
  providers: [ContactBookDataService]
})
export class ContactBookDataModule {}
