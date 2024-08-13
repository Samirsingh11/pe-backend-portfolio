import { IsString } from 'class-validator';

export class UploadImage {
  @IsString()
  type: string;

  meta: any;
}
