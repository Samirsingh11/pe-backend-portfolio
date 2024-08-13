import { Module } from '@nestjs/common';
import { LinksDataService } from './links_data.service';
import { LinksDataController } from './links_data.controller';

@Module({
  controllers: [LinksDataController],
  providers: [LinksDataService]
})
export class LinksDataModule {}
