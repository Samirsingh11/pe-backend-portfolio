import { Body, Controller, Get, Post } from '@nestjs/common';
import { ImgHelperService } from './img_helper.service';
import { UploadImage } from './dto/img_helper.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';

@Controller('img_handler')
export class ImgHelperController {
  constructor(private readonly imgHelperService: ImgHelperService) {}

  @Post('up')
  uploadProfilePic(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() uploadImage: UploadImage,
  ) {
    return this.imgHelperService.generatePreSignedPutUrl(
      (
        jwtDecoded.user_id +
        (Math.random() * 100000 + 10) +
        (Math.random() * 777777777 + 50)
      ).toString(),
      uploadImage.type,
    );
  }

  @Post('invite_card')
  uploadInviteCard(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() uploadImage: UploadImage,
  ) {
    console.log({ uploadImage });
    return this.imgHelperService.generatePreSignedPutUrlInvite(
      (jwtDecoded.user_id + 'share' + uploadImage.meta.num).toString(),
      uploadImage.type,
    );
  }
}
