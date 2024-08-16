import { IsOptional, IsString } from 'class-validator';

export class CreateFcmHandlerDto {
  @IsString()
  @IsOptional()
  token: string;
}
