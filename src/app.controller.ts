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
import { InjectRepository } from '@nestjs/typeorm';
import { KeyVault } from './utils/key_vault/entities/key_vault.entity';
import { Repository } from 'typeorm';
import { configService } from './utils/config_service.util';

export const defaultConstants = {
  lateInitInstaAppId: configService.getValue('INSTAGRAM_APP_ID', false) || '',
  settingsScreenShareText: 'share the app',
  mixPannelToken: configService.getValue('MIXPANEL_TOKEN', false) || '',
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
  lateInitTotalContactsInvite: 5,
  questionFlow: Math.floor(Math.random() * 3),
  // showPremiumPopUpOnPayButton: false,
};

@Controller('os')
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,

    @InjectRepository(KeyVault)
    private readonly keyVaultRepo: Repository<KeyVault>,
    @Inject(forwardRef(() => SearchService))
    private readonly searchService: SearchService,
  ) {}

  @SkipAuth()
  @Get('configs')
  async constants(
    @Body() body,
    @Request() req,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) device_id: string,
  ) {
    let user_id;
    try {
      const token = req.get('authorization')?.replace('Bearer', '').trim();
      const tokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo?.user_id;
      await redDotHeadersHandler(user_id, this.searchService, req);
    } catch (e) {}

    const overrideConstants = {};

    if (user_id != null) {
      const response = (
        await this.keyVaultRepo.query(
          `
        UPDATE
          user_master
        set
          question_flow = COALESCE(user_master.question_flow, $2)
        where
          id = $1 RETURNING user_master.question_flow
        `,
          [user_id, Math.floor(Math.random() * 3)],
        )
      )?.[0]?.[0];

      defaultConstants.questionFlow = +response?.['question_flow'];
    }

    if (device_id) {
      const data = await this.keyVaultRepo.query(
        `
        select
          pnr.number,um.id
        from
          user_detailed_data udd
          left join user_master um on um.id=udd.user_id
          left join phone_number pnr on pnr.id=um.phone_number_id
        where
          udd.current_device_id = $1
        `,
        [device_id],
      );
      // BUG FIX, mixpanel

      if (data?.number?.[0] != '1' || data.id == null) {
        overrideConstants['mixPannelToken'] =
          configService.getValue('MIXPANEL_TOKEN', false) || '';
      }
    }

    return { ...defaultConstants, ...overrideConstants };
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
