import { Body, Controller, Get, Post, Request } from '@nestjs/common';
import { AppService } from './app.service';
import { SkipAuth } from './auth/decorators/skip_auth/skip_auth.decorator';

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
  async events(@Body() body) {
    console.log({ body }, body.meta);
  }

  @Post('otp')
  getHello(@Body() dd) {
    console.log({ dd });
  }
}
