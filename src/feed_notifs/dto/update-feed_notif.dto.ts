import { PartialType } from '@nestjs/mapped-types';
import { CreateFeedNotifDto } from './create-feed_notif.dto';

export class UpdateFeedNotifDto extends PartialType(CreateFeedNotifDto) {}
