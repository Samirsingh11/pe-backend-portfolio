import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
} from '@nestjs/common';
import { UserService } from './user.service';
import { PhaseOfLifeDto, UpdateUserDto } from './dto/update-user.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { GetYapsDto } from './dto/create-user.dto';
import { SkipAuth } from '../auth/decorators/skip_auth/skip_auth.decorator';
import { TokenInfo } from '../auth/interfaces/token_info.interface';
import { CustomJwtStrategyVerifier } from '../utils/customJwtVerify.util';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  findOne(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.userService.findSelfUser(jwtDecoded.user_id);
  }

  @SkipAuth()
  @Post('loc')
  updateLocation(@Request() req) {
    const token = req.get('authorization')?.replace('Bearer', '').trim();
    let tokenInfo: TokenInfo;
    if (token) {
      tokenInfo = CustomJwtStrategyVerifier(token);
    }
    // console.log({ token });
    // return this.userService.updateLocation();
  }

  @Post('details/update')
  update(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() updateUserDto: UpdateUserDto,
  ) {
    return this.userService.update(jwtDecoded, updateUserDto);
  }

  @Post('details/insti')
  updatePhaseOfLife(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() phaseOfLifeDto: PhaseOfLifeDto,
  ) {
    return this.userService.updatePol(jwtDecoded, phaseOfLifeDto);
  }

  @Get('delete_acc')
  deleteAccount(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    this.userService.deleteAccHandler(jwtDecoded.user_id);
  }

  @Get('deactivate_acc')
  deactivateAccount(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    this.userService.deactivateAccount(jwtDecoded.user_id);
  }

  @Post('yaps')
  getYaps(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getYapsDto: GetYapsDto,
  ) {
    return this.userService.getYaps(
      jwtDecoded.user_id,
      getYapsDto.user_id,
      jwtDecoded.is_new_user,
    );
  }
}
