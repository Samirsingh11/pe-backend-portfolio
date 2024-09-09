import { Module } from '@nestjs/common';
import { SlackHelperService } from './slack_helper.service';
import { SlackHelperController } from './slack_helper.controller';

@Module({
  controllers: [SlackHelperController],
  providers: [SlackHelperService]
})
export class SlackHelperModule {}
