import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { SlackHelperService } from './slack_helper.service';
import { CreateSlackHelperDto } from './dto/create-slack_helper.dto';
import { UpdateSlackHelperDto } from './dto/update-slack_helper.dto';

@Controller('slack-helper')
export class SlackHelperController {
  constructor(private readonly slackHelperService: SlackHelperService) {}

  @Post()
  create(@Body() createSlackHelperDto: CreateSlackHelperDto) {
    return this.slackHelperService.create(createSlackHelperDto);
  }
}
