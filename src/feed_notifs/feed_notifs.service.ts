import { Injectable } from '@nestjs/common';
import { CreateFeedNotifDto } from './dto/create-feed_notif.dto';
import { UpdateFeedNotifDto } from './dto/update-feed_notif.dto';

@Injectable()
export class FeedNotifsService {
  create(createFeedNotifDto: CreateFeedNotifDto) {
    return 'This action adds a new feedNotif';
  }

  findAll() {
    return `This action returns all feedNotifs`;
  }

  findOne(id: number) {
    return `This action returns a #${id} feedNotif`;
  }

  update(id: number, updateFeedNotifDto: UpdateFeedNotifDto) {
    return `This action updates a #${id} feedNotif`;
  }

  remove(id: number) {
    return `This action removes a #${id} feedNotif`;
  }
}
