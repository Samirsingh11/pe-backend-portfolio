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
  Req,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RequestOtp, VerifyOtpDto } from './dto/create-auth.dto';
import { VerificaitonService } from '../verificaiton/verificaiton.service';
import { ERROR_MESSAGE } from '../utils/error_message.util';
import { OtpType } from '../verificaiton/enums/verification.enum';
import { GetHeaderCustom } from './decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from './enums/auth.enum';
import { UserService } from '../user/user.service';
import { SkipAuth } from './decorators/skip_auth/skip_auth.decorator';
import { JwtProcessed } from './decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from './interfaces/jwt_response_interface';
import { JwtRefreshAuthGuard } from './guards/jwt-rt-auth.gaurd';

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

  @SkipAuth()
  @UseGuards(JwtRefreshAuthGuard)
  @Post('refresh')
  refresh(@Req() req) {
    return this.authService.authRefresh(req.user_id, req);
  }

  @Get('logout')
  logout(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.userService.logOut(jwtDecoded.user_id);
  }

  @SkipAuth()
  @Post('req_otp')
  requestOtp(@Body() requestOtp: RequestOtp) {
    return this.verificationService.sendOtp(requestOtp);
  }

  @SkipAuth()
  @Post('verification')
  async OtpVerification(
    @Body() verifyOtpDto: VerifyOtpDto,
    @Body() any: any,
    @GetHeaderCustom(HeadersKeyEnum.AppVersion) appversion: string,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) device_id: string,
    @Req() req,
  ) {
    // const fs = require('fs');
    // fs.writeFileSync('auth_ddddd', JSON.stringify(any));
    let data = await this.verificationService.verifyOtp(verifyOtpDto);

    if (data.result == '0') {
      throw new BadRequestException(ERROR_MESSAGE.INCORRECT_OTP);
    }

    switch (data.type) {
      case OtpType.SIGNUP:
        // login if number alread exists
        return await this.userService.userSignup(
          verifyOtpDto,
          appversion,
          device_id,
          req,
        );
      case OtpType.LOGIN:
        return await this.userService.login(
          verifyOtpDto.verification_data.phone_number,
          appversion,
          req,
        );
    }
  }
}
