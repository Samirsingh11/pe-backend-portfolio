import { Body, Controller, Get, Post, Request } from '@nestjs/common';
import { AppService } from './app.service';
import { SkipAuth } from './auth/decorators/skip_auth/skip_auth.decorator';
import { GetHeaderCustom } from './auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from './auth/enums/auth.enum';

@Controller('os')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @SkipAuth()
  @Get('configs')
  async constants() {
    return {
      lateInitInstaAppId: '',
      settingsScreenShareText: 'share the app',
      mixPannelToken: '',
    };
  }

  @SkipAuth()
  @Post('events')
  async events(
    @Body() body,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) device_id: string,
  ) {
    console.log({ device_id }, { body }, body.meta);
  }

  @Post('otp')
  getHello(@Body() dd) {
    console.log({ dd });
  }
}
