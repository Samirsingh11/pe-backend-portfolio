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
import { QuestionsService } from './questions.service';
import {
  AttemptQuestionDto,
  CreateQuestionDto,
  GetQuestionsDto,
  MoreOptionsDto,
} from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { randomRangeSleep } from '../utils/sleep.util';

@Controller('polls')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  // friends data
  @Get()
  async getpolls(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Request() req,
  ) {
    return await this.questionsService.getPollsNew(jwtDecoded, req);
  }

  @Post('share')
  async getData(@Body() bb: any) {
    await randomRangeSleep(10, 5);
  }

  // friends data
  @Post('options')
  getOptions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() moreOptionsDto: MoreOptionsDto,
    @Request() req,
  ) {
    return this.questionsService.getMoreOptions(
      moreOptionsDto.activity_id,
      jwtDecoded.user_id,
      jwtDecoded.is_new_user,
      req,
    );
  }

  // friends data
  @Post('attempt')
  attemptQuestion(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() attemptQuestionDto: AttemptQuestionDto,
    @Request() req,
  ) {
    return this.questionsService.attemptQuestion(
      attemptQuestionDto,
      jwtDecoded.user_id,
      req,
    );
  }

  @Post('coin_question')
  async coinQuestion(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getQuestionsDto: GetQuestionsDto,
  ) {
    return await this.questionsService.getCoinsQuestons();
  }
}
