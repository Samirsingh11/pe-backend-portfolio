import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
} from '@nestjs/common';
import { FcmHandlerService } from './fcm-handler.service';
import { CreateFcmHandlerDto } from './dto/create-fcm-handler.dto';
import { UpdateFcmHandlerDto } from './dto/update-fcm-handler.dto';
import { SkipAuth } from '../auth/decorators/skip_auth/skip_auth.decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { CustomJwtStrategyVerifier } from '../utils/customJwtVerify.util';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';
import { GetHeaderCustom } from '../auth/decorators/get_headers/get_header.decorator';

@Controller('fcm_handler')
export class FcmHandlerController {
  constructor(private readonly fcmHandlerService: FcmHandlerService) {}

  @SkipAuth()
  @Post()
  create(
    @Request() req,
    @Body() createFcmHandlerDto: CreateFcmHandlerDto,
    @Body() dd,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) deviceId: string,
  ) {
    console.log({ deviceId });

    // return;
    const token = req.get('authorization')?.replace('Bearer', '').trim();
    let user_id;
    let tokenInfo: TokenInfo;
    if (token) {
      tokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo?.user_id;
    }
    return this.fcmHandlerService.create(
      user_id,
      deviceId,
      createFcmHandlerDto,
    );
  }
}
