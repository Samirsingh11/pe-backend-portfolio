import { IsArray, IsEnum, IsNumber } from 'class-validator';
import { RelationActionTypeEnum } from '../enums/relations.enum';

export class RelationHandlerDto {
  @IsNumber()
  friend_id: number;

  @IsEnum(RelationActionTypeEnum)
  action: RelationActionTypeEnum;
}

export class SendBuchRequest {
  @IsArray()
  ids: number[];
}

export class GetFriendUserDto {
  @IsNumber()
  friend_id: number;
}
