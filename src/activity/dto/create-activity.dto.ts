import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
} from 'class-validator';
import { ActivityRevealType } from '../../questions/enums/questions.enum';

export class CreateActivityDto {}

export class InboxYouPagination {
  @IsOptional()
  @IsString()
  pagination_key: string;
}

export class InboxFriendsPagination {
  @IsOptional()
  @IsString()
  pagination_key: string;

  @IsOptional()
  @IsBoolean()
  on_screen: boolean;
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
