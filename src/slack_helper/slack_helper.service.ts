import { Injectable } from '@nestjs/common';
import { CreateSlackHelperDto } from './dto/create-slack_helper.dto';
import { UpdateSlackHelperDto } from './dto/update-slack_helper.dto';

@Injectable()
export class SlackHelperService {
  create(createSlackHelperDto: CreateSlackHelperDto) {
    return 'This action adds a new slackHelper';
  }
}
