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

@Controller('share')
export class ShareDataController {
  constructor(private readonly shareDataService: ShareDataService) {}

  @Post()
  create(@Body() createShareDatumDto: CreateShareDatumDto) {
    console.log({ createShareDatumDto });
  }
}
