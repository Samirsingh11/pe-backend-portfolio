import { Module } from '@nestjs/common';
import { FcmHandlerService } from './fcm-handler.service';
import { FcmHandlerController } from './fcm-handler.controller';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FcmHandler } from './entities/fcm-handler.entity';

@Module({
  imports: [TypeOrmModule.forFeature([FcmHandler])],
  controllers: [FcmHandlerController],
  providers: [FcmHandlerService],
})
export class FcmHandlerModule {}
