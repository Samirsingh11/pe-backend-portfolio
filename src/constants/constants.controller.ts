import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { ConstantsService } from './constants.service';
import { CreateConstantDto } from './dto/create-constant.dto';
import { UpdateConstantDto } from './dto/update-constant.dto';

@Controller('secret/configs')
export class ConstantsController {
  constructor(private readonly constantsService: ConstantsService) {}

  @Post()
  create(@Body() createConstantDto: CreateConstantDto) {
    return this.constantsService.create(createConstantDto);
  }
}
