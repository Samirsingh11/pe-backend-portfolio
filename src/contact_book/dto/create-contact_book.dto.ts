import { Type } from 'class-transformer';
import {
  IsArray,
  IsString,
  IsBoolean,
  IsOptional,
  isEnum,
  IsNumber,
  IsEnum,
} from 'class-validator';
import { MainFeaturesEnum } from '../../features/enums/features.enum';

export class IndividualContactDto {
  @IsArray()
  names: string[];

  // @Matches(regexConstants.mobile_regex)
  @IsString()
  phone: string;

  @IsString()
  country_code: string;

  @IsBoolean()
  is_valid: boolean;

  @IsBoolean()
  @IsOptional()
  is_active: boolean;

  @IsOptional()
  @IsArray()
  emails: string[];
}
export class CreateContactsInfoDto {
  @Type(() => IndividualContactDto)
  contacts: IndividualContactDto[];

  @IsOptional()
  @IsBoolean()
  force: boolean;
}

export class SuggestionsPaginationDto {
  @IsNumber()
  type: 0 | 1 | 2 | 3 | 4;

  @IsNumber()
  pagination_key: number;

  @IsOptional()
  @IsBoolean()
  from_send_yap_screen: boolean;
}

export class ProfileSuggestionsDto {
  @IsOptional()
  @IsNumber()
  other_user_id: number;

  @IsNumber()
  @IsOptional()
  pagination_key: number;
}

export class GetInviteDto {
  @IsNumber()
  @IsOptional()
  pagination_key: number;
}

export class InviteUserDto {
  @IsNumber()
  id: number;
}

export class ProductSuggestions {
  @IsNumber()
  @IsOptional()
  pagination_key: number;

  @IsString()
  @IsOptional()
  query: string;

  @IsEnum(MainFeaturesEnum)
  type: MainFeaturesEnum;
}

export class FriendsSuggestionsListDto {
  @IsOptional()
  @IsNumber()
  user_id: number;

  @IsOptional()
  @IsNumber()
  pagination_key: number;

  @IsOptional()
  @IsString()
  query: string;
}

export class AddFriendDto {
  @IsOptional()
  @IsBoolean()
  from_yap_screen: boolean;
}
