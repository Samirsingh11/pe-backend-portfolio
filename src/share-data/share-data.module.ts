import { forwardRef, Module } from '@nestjs/common';
import { ShareDataService } from './share-data.service';
import { ShareDataController } from './share-data.controller';
import { ContactBookModule } from '../contact_book/contact_book.module';

@Module({
  imports: [forwardRef(() => ContactBookModule)],
  controllers: [ShareDataController],
  providers: [ShareDataService],
})
export class ShareDataModule {}
