import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Inject,
  forwardRef,
  BadRequestException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RequestOtp, VerifyOtpDto } from './dto/create-auth.dto';
import { VerificaitonService } from '../verificaiton/verificaiton.service';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { OtpType } from '../verificaiton/enums/verification.enum';
import { GetHeaderCustom } from './decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from './enums/auth.enum';
import { UserService } from '../user/user.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,

    @Inject(forwardRef(() => VerificaitonService))
    private readonly verificationService: VerificaitonService,

    @Inject(forwardRef(() => UserService))
    private readonly userService: UserService,
  ) {}

  // @Post()
  // create(@Body() createAuthDto: CreateAuthDto) {
  //   return this.authService.create(createAuthDto);
  // }

  // @Get()
  // findAll() {
  //   return this.authService.findAll();
  // }

  // @Get(':id')
  // findOne(@Param('id') id: string) {
  //   return this.authService.findOne(+id);
  // }

  // @Patch(':id')
  // update(@Param('id') id: string, @Body() updateAuthDto: UpdateAuthDto) {
  //   return this.authService.update(+id, updateAuthDto);
  // }

  // @Delete(':id')
  // remove(@Param('id') id: string) {
  //   return this.authService.remove(+id);
  // }

  @Post('req_otp')
  requestOtp(@Body() requestOtp: RequestOtp) {
    return this.verificationService.sendOtp(requestOtp);
  }

  @Post('verification')
  async OtpVerification(
    @Body() verifyOtpDto: VerifyOtpDto,
    @GetHeaderCustom(HeadersKeyEnum.AppVersion) appversion: string,
  ) {
    let data = await this.verificationService.verifyOtp(verifyOtpDto);

    if (data.result == '0') {
      throw new BadRequestException(ERROR_MESSAGE.INCORRECT_OTP);
    }

    switch (data.type) {
      case OtpType.SIGNUP:
        // login if number alread exists
        return await this.userService.userSignup(verifyOtpDto, appversion);
      case OtpType.LOGIN:
        return await this.userService.login(
          verifyOtpDto.verification_data.phone_number,
          appversion,
        );
    }
  }
}
