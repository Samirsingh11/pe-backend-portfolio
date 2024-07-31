import { Module } from '@nestjs/common';
import { ShareDataService } from './share-data.service';
import { ShareDataController } from './share-data.controller';

@Module({
  controllers: [ShareDataController],
  providers: [ShareDataService]
})
export class ShareDataModule {}
