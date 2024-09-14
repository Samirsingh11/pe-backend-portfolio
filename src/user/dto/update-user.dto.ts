import { PartialType } from '@nestjs/mapped-types';
import { IsOptional, IsString, IsNumber, IsEnum } from 'class-validator';
import { GradeStatusEnum } from '../../phase_of_life/enums/grade_status.enum';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  first_name: string;

  @IsOptional()
  @IsString()
  last_name: string;

  @IsOptional()
  @IsNumber()
  gender: number;

  @IsOptional()
  @IsString()
  profile_pic: string;

  @IsOptional()
  @IsString()
  snapchat: string;
}

export class PhaseOfLifeDto {
  @IsNumber()
  institution_id: number;

  @IsEnum(GradeStatusEnum)
  grade_status: GradeStatusEnum;
}
