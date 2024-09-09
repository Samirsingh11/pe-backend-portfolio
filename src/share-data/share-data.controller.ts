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

@Controller('share')
export class ShareDataController {
  constructor(private readonly shareDataService: ShareDataService) {}

  @Post()
  async create(
    @Body() createShareDatumDto: CreateShareDatumDto,
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
  ) {
    const data = await this.shareDataService.create(
      jwtDecoded.user_id,
      createShareDatumDto,
    );

    return data;
  }
}
