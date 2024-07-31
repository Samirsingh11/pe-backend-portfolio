import { IsString } from 'class-validator';

export class CreateFcmHandlerDto {
  @IsString()
  token: string;
}
