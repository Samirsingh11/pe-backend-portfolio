import { Module } from '@nestjs/common';
import { FeedNotifsService } from './feed_notifs.service';
import { FeedNotifsController } from './feed_notifs.controller';

@Module({
  controllers: [FeedNotifsController],
  providers: [FeedNotifsService]
})
export class FeedNotifsModule {}
