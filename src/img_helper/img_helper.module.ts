import { Module } from '@nestjs/common';
import { ImgHelperService } from './img_helper.service';
import { ImgHelperController } from './img_helper.controller';

@Module({
  controllers: [ImgHelperController],
  providers: [ImgHelperService],
  exports: [ImgHelperService],
})
export class ImgHelperModule {}
