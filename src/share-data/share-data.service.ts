import { forwardRef, Inject, Injectable } from '@nestjs/common';
import { CreateShareDatumDto } from './dto/create-share-datum.dto';
import { UpdateShareDatumDto } from './dto/update-share-datum.dto';
import { ContactBookService } from '../contact_book/contact_book.service';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
} from '../cache_helper/cache_helper.service';
import { globalLogger } from '../app.module';

@Injectable()
export class ShareDataService {
  constructor(
    @Inject(forwardRef(() => ContactBookService))
    private readonly contactBookService: ContactBookService,

    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {}

  async whichProductToAlot(page: string) {
    let product: 'reveal' | 'questions' = null;

    if (page.includes('InboxQuestionView')) {
      product = 'reveal';
    } else if (page.includes('QuestionsScreen')) {
      product = 'questions';
    }

    return product;
  }

  async create(
    self_user_id: number,
    createShareDatumDto: CreateShareDatumDto,
    req_time: string,
    device_id: string,
  ) {
    let { page_id, raw, resource_id, status, timestamp } = createShareDatumDto;

    // TODO setup engagement
    // await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.device_local_events>(
    //   `random_${Math.random()}_${self_user_id}`,
    //   {
    //     currentPage: raw + '_' + status,
    //     eventTIme: req_time,
    //     isAppInForeground: false,
    //     social_apps: [],
    //     device_id: null,
    //     user_id: self_user_id,
    //   },
    //   eventDataListenerNameEnum.device_local_events,
    //   new Date().getTime(),
    // );
    const isInvite =
      page_id.includes('InviteScreen') || page_id.includes('AddFriendScreen');

    const shareText = page_id.split('_')[0];
    const isShare = shareText == 'share-purpose' ? true : false;

    if (isShare) {
      page_id = page_id.split('_')[1];
    }

    await this.cacheHelperService
      .pushEvent<eventDataListenerNameEnum.device_local_events>(
        `did_share_or_invite_${self_user_id}_${Math.random()}`,
        {
          engagement_type: isInvite
            ? `invite_${raw}_${status}`
            : `share_${raw}_${status}`,
          eventTIme: new Date(req_time).toISOString(),
          currentPage: null,
          device_id: device_id,
          end_session: false,
          isAppInForeground: false,
          social_apps: null,
          user_id: self_user_id,
        },
        eventDataListenerNameEnum.device_local_events,
      )
      .catch((e) =>
        globalLogger.error(
          `invite_deive_event_fail: ${e} ${JSON.stringify(e)}`,
        ),
      );

    if (isInvite && status == 'ShareResultStatus.success') {
      const data = await this.whichProductToAlot(page_id);
      const result = await this.contactBookService.invite(
        self_user_id,
        resource_id,
        data,
      );

      return result;
    } else if (isShare) {
      const data = await this.whichProductToAlot(page_id);
      const result = await this.contactBookService.hasShared(
        self_user_id,
        data,
      );

      return result;
    }
  }
}
