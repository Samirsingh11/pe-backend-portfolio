import { Module } from '@nestjs/common';
import { FcmHandlerService } from './fcm-handler.service';
import { FcmHandlerController } from './fcm-handler.controller';

@Module({
  controllers: [FcmHandlerController],
  providers: [FcmHandlerService]
})
export class FcmHandlerModule {}
