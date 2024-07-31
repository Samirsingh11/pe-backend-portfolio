import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { FeedNotifsService } from './feed_notifs.service';
import { CreateFeedNotifDto } from './dto/create-feed_notif.dto';
import { UpdateFeedNotifDto } from './dto/update-feed_notif.dto';

@Controller('feed-notifs')
export class FeedNotifsController {
  constructor(private readonly feedNotifsService: FeedNotifsService) {}
}
