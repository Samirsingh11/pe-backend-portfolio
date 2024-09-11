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

@Controller('os')
export class AppController {
  constructor(
    private readonly appService: AppService,
    @Inject(forwardRef(() => CacheHelperService))
    private readonly cacheHelperService: CacheHelperService,
  ) {}

  @SkipAuth()
  @Get('configs')
  async constants() {
    return {
      lateInitInstaAppId: '',
      settingsScreenShareText: 'share the app',
      mixPannelToken: '',
      // showUpdatePopup: true,
      // showUpdatePopNotForce: true,
    };
  }

  @SkipAuth()
  @Post('events')
  async events(
    @Body() body,
    @Request() req,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) deviceId: string,
  ) {
    const token = req.get('authorization')?.replace('Bearer', '').trim();
    let user_id;
    try {
      const tokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo?.user_id;
    } catch (e) {}

    console.log({ body });
    await this.cacheHelperService.pushEvent<eventDataListenerNameEnum.device_local_events>(
      `${Math.random()}_${deviceId}`,
      {
        currentPage: body['current_page'],
        eventTIme: body['datetime'],
        isAppInForeground: body['meta']['isAppInForeground'],
        social_apps: body['meta']['social_apps'],
        user_id,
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
