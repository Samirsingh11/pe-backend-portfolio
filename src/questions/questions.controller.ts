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
  MoreOptionsDto,
} from './dto/create-question.dto';
import { UpdateQuestionDto } from './dto/update-question.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';

@Controller('polls')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Get()
  getpolls(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.questionsService.getPolls(jwtDecoded);
  }

  @Post('options')
  getOptions(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() moreOptionsDto: MoreOptionsDto,
  ) {
    return this.questionsService.getMoreOptions(
      moreOptionsDto.activity_id,
      jwtDecoded.user_id,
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

  // @Post('sender_data')
  // revealActivity(@JwtProcessed() jwtDecoded: jwtResponseInterface){
  //   return this.questionsService.
  // }
}
