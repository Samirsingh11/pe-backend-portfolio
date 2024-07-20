import { Type } from 'class-transformer';
import {
  IsArray,
  IsString,
  IsBoolean,
  IsOptional,
  isEnum,
  IsNumber,
} from 'class-validator';

export class IndividualContactDto {
  @IsArray()
  names: string[];

  // @Matches(regexConstants.mobile_regex)
  @IsString()
  phone: string;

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
  type: 0 | 1 | 2 | 3;

  @IsNumber()
  pagination_key: number;
}

export class ProfileSuggestionsDto {
  @IsOptional()
  @IsNumber()
  user_id: number;

  @IsNumber()
  @IsOptional()
  pagination_key: number;
}
