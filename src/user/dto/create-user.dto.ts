import { IsNumber, IsOptional, IsString } from 'class-validator';

export class GetYapsDto {
  @IsNumber()
  @IsOptional()
  user_id: number;
}
