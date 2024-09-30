import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  IsBoolean,
} from 'class-validator';
import { IsNull } from 'typeorm';
import { GradeStatusEnum } from '../../phase_of_life/enums/grade_status.enum';
import { InstitutionTypeEnum } from '../../institution/enums/institution_type.enum';
import { isBooleanObject } from 'util/types';

export class CreateSearchDto {
  @IsNumber()
  pagination_key: number;

  @IsString()
  seq_key: string;

  @IsString()
  query: string;
}

export class SearchInstitutionDto {
  @IsNumber()
  latitude: number;

  @IsNumber()
  longitude: number;

  @IsEnum(GradeStatusEnum)
  grade_status: GradeStatusEnum;

  @IsString()
  @IsOptional()
  query: string;

  @IsOptional()
  @IsNumber()
  pagination_key: number;
}

export class NumberSearchDto {
  numbers: string[];

  @IsOptional()
  @IsBoolean()
  from_send_yap_screen: boolean;
}
