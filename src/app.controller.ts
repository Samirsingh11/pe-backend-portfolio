import {
  Body,
  Controller,
  forwardRef,
  Get,
  Inject,
  Post,
  Request,
} from '@nestjs/common';
import { AppService } from './app.service';
import { SkipAuth } from './auth/decorators/skip_auth/skip_auth.decorator';
import { GetHeaderCustom } from './auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from './auth/enums/auth.enum';
import {
  CacheHelperService,
  eventDataListenerNameEnum,
} from './cache_helper/cache_helper.service';
import { CustomJwtStrategyVerifier } from './utils/customJwtVerify.util';
import { SearchService } from './search/search.service';
import { redDotHeadersHandler } from './utils/red_dot_headers_handler';

export const defaultConstants = {
  lateInitInstaAppId: '',
  settingsScreenShareText: 'share the app',
  mixPannelToken: '',
  MilisInboxLoadTime: 500,
  inviteImgBaseUrl: 'http://portfolio.example.invalid/',
  showCanDonate: false,
  lateInitFirstNameChangeCount: 2,
  lateInitLastNameChangeCount: 2,
  lateInitGenderChangeCount: 2,
  lateInitGradeChangeCount: 5,
  lateInitInstiChangeCount: 2,
  showDeleteAccButtomSheetModal: false,
  shareQuestionPrompt: `I can't stop stalking their Instagram`,
  imgLoadTimeMilis: 1000,
  // showPremiumPopUpOnPayButton: false,
};

@Controller('os')
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,
  ) {}

  @SkipAuth()
  @Get('configs')
  async constants(@Body() body, @Request() req) {
    try {
      const token = req.get('authorization')?.replace('Bearer', '').trim();
      let user_id;
      const tokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo?.user_id;
      await redDotHeadersHandler(user_id, this.searchService, req);
    } catch (e) {}

    return { ...defaultConstants };
  }

  @SkipAuth()
  @Post('events')
  async events(
    @Body() body,
    @Request() req,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) deviceId: string,
  ) {
    if (!body['meta']) {
      return;
    }

    const token = req.get('authorization')?.replace('Bearer', '').trim();
    let user_id;
    try {
      const tokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo?.user_id;
      await redDotHeadersHandler(user_id, this.searchService, req);
    } catch (e) {}

    // check test number is being done on event listning side
    await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.device_local_events>(
      `${Math.random()}_${deviceId}`,
      {
        currentPage: body['current_page'],
        eventTIme: body['datetime'],
        isAppInForeground: body['meta']['isAppInForeground'],
        social_apps: body['meta']['social_apps'],
        user_id,
        device_id: deviceId,
      },
      eventDataListenerNameEnum.device_local_events,
      new Date(body['datetime']).getTime(),
    );
  }

  @Post('otp')
  getHello(@Body() dd) {
    console.log({ dd });
  }
}
