import { IsNotEmpty, IsNumber, IsOptional } from 'class-validator';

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
