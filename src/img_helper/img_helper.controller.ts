import { Controller } from '@nestjs/common';
import { ImgHelperService } from './img_helper.service';

@Controller('img-helper')
export class ImgHelperController {
  constructor(private readonly imgHelperService: ImgHelperService) {}
}
