import { IsEnum, IsNotEmpty, IsNumber, IsOptional } from 'class-validator';
import { MainFeaturesEnum } from '../../features/enums/features.enum';

export class CreateQuestionDto {}

export class MoreOptionsDto {
  @IsNumber()
  activity_id: number;
}

export class AttemptQuestionDto {
  @IsNumber()
  @IsNotEmpty()
  activity_id: number;

  @IsOptional()
  @IsNumber()
  option_id: number;
}

export class GetQuestionsDto {
  @IsEnum(MainFeaturesEnum)
  type: MainFeaturesEnum;
}
