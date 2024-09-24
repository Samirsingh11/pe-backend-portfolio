import { forwardRef, Module } from '@nestjs/common';
import { ShareDataService } from './share-data.service';
import { ShareDataController } from './share-data.controller';
import { ContactBookModule } from '../contact_book/contact_book.module';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';

@Module({
  imports: [
    forwardRef(() => ContactBookModule),
    forwardRef(() => CacheHelperModule),
  ],
  controllers: [ShareDataController],
  providers: [ShareDataService],
})
export class ShareDataModule {}
