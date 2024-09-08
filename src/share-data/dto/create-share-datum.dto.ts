import { IsBIC, IsBoolean, IsNumber, IsString } from 'class-validator';
import { IsNull } from 'typeorm';

export class CreateShareDatumDto {
  //   @IsString()
  timestamp: string;

  //   @IsBoolean()
  status: string;

  raw: string;

  //   @IsString()
  page_id: string;

  //   @IsNumber()
  resource_id: number;
}
