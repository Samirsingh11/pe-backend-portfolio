import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { ActivityService } from './activity.service';
import {
  CreateActivityDto,
  GetPollDataDto,
  InboxFriendsPagination,
  InboxYouPagination,
  RevealPollData,
} from './dto/create-activity.dto';
import { UpdateActivityDto } from './dto/update-activity.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { PolicyType } from '@aws-sdk/client-cloudwatch-logs';

@Controller('inbox')
export class ActivityController {
  constructor(private readonly activityService: ActivityService) {}

  @Post('you')
  async Inbox(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() inboxYouPagination: InboxYouPagination,
  ) {
    return this.activityService.inbox(jwtDecoded, inboxYouPagination);
  }

  @Post('friends')
  async friends(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() inboxFriendsPagination: InboxFriendsPagination,
  ) {
    return this.activityService.mainFeed(
      jwtDecoded.user_id,
      inboxFriendsPagination,
    );
  }

  @Post('has_inbox')
  async hasInbox(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return { inbox: 10, activity: 1 };
  }

  @Post('p_data')
  async pollData(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getPollDataDto: GetPollDataDto,
  ) {
    return this.activityService.getPollData(jwtDecoded.user_id, getPollDataDto);
  }

  @Post('p_user')
  async reveal(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() revealPollData: RevealPollData,
  ) {
    return this.activityService.revealActivity(
      revealPollData.activity_id,
      jwtDecoded.user_id,
      revealPollData.type,
    );
  }
}
