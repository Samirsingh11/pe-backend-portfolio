import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPhoneNumber,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  isPhoneNumber,
} from 'class-validator';
import { OtpType } from '../../verificaiton/enums/verification.enum';
import { regexConstants } from '../constants/regex.constatnts';
import { Type } from 'class-transformer';
import { GradeStatusEnum } from '../../phase_of_life/enums/grade_status.enum';

export class RequestOtp {
  @IsNumber()
  phone_number: number;

  @IsEnum(OtpType)
  @IsNotEmpty()
  type: OtpType;
}

export class VerificationDataDto {
  // @Matches(regexConstants.us_phone_numbers)
  @IsNumber()
  phone_number: number;

  @Matches(regexConstants.otp)
  @IsNumber()
  otp: number;

  @IsEnum(OtpType)
  type: OtpType;
}

export class SignupObjDto {
  @IsNumber()
  @Min(12)
  age: number;

  @IsNumber()
  institution_id: number;

  @IsEnum(GradeStatusEnum)
  grade_status: GradeStatusEnum;

  @IsNotEmpty()
  lat: number;

  @IsNotEmpty()
  long: number;
}

export class VerifyOtpDto {
  @Type(() => VerificationDataDto)
  verification_data: VerificationDataDto;

  @IsOptional()
  @Type(() => SignupObjDto)
  user_signup_obj: SignupObjDto;
}
