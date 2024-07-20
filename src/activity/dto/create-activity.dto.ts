import { IsNumber, IsOptional } from 'class-validator';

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
