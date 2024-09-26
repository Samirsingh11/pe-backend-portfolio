import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { ShareDataService } from './share-data.service';
import { CreateShareDatumDto } from './dto/create-share-datum.dto';
import { UpdateShareDatumDto } from './dto/update-share-datum.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { GetHeaderCustom } from '../auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';

@Controller('share')
export class ShareDataController {
  constructor(private readonly shareDataService: ShareDataService) {}

  @Post()
  async create(
    @Body() createShareDatumDto: CreateShareDatumDto,
    @GetHeaderCustom(HeadersKeyEnum.st) req_time: string,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) DEVICEID: string,
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
  ) {
    const data = await this.shareDataService.create(
      jwtDecoded.user_id,
      createShareDatumDto,
      req_time,
      DEVICEID,
    );

    return data;
  }
}
