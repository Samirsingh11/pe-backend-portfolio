import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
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

  @Get()
  getpolls(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.questionsService.getPollsNew(jwtDecoded);
  }

  @Post('share')
  async getData(@Body() bb: any) {
    await randomRangeSleep(10, 5);
  }

  @Post('options')
  getOptions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() moreOptionsDto: MoreOptionsDto,
  ) {
    return this.questionsService.getMoreOptions(
      moreOptionsDto.activity_id,
      jwtDecoded.user_id,
      jwtDecoded.is_new_user,
    );
  }

  @Post('attempt')
  attemptQuestion(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() attemptQuestionDto: AttemptQuestionDto,
  ) {
    return this.questionsService.attemptQuestion(
      attemptQuestionDto,
      jwtDecoded.user_id,
    );
  }

  @Post('coin_question')
  async coinQuestion(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getQuestionsDto: GetQuestionsDto,
  ) {
    // return this.questionsService.getProductQuestion(1);
  }
}
