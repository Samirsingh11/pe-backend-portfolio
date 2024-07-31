import { IsEnum, IsNumber, IsOptional } from 'class-validator';
import { ActivityRevealType } from '../../questions/enums/questions.enum';

export class CreateActivityDto {}

export class InboxYouPagination {
  @IsOptional()
  @IsNumber()
  pagination_key: number;
}

export class InboxFriendsPagination {
  @IsOptional()
  @IsNumber()
  pagination_key: number;
}

export class GetPollDataDto {
  @IsNumber()
  activity_id: number;
}

export class RevealPollData {
  @IsEnum(ActivityRevealType)
  type: ActivityRevealType;

  @IsNumber()
  activity_id: number;
}
