import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { LinksDataService } from './links_data.service';
import { CreateLinksDatumDto } from './dto/create-links_datum.dto';
import { UpdateLinksDatumDto } from './dto/update-links_datum.dto';

@Controller('links_data')
export class LinksDataController {
  constructor(private readonly linksDataService: LinksDataService) {}

  @Post()
  create(@Body() createLinksDatumDto: any) {
    console.log({ createLinksDatumDto });
  }
}
