import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { UserService } from './user.service';
import { PhaseOfLifeDto, UpdateUserDto } from './dto/update-user.dto';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { GetYapsDto } from './dto/create-user.dto';

@Controller('user')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  findOne(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.userService.findSelfUser(jwtDecoded.user_id);
  }

  @Post('loc')
  updateLocation(@JwtProcessed() jwtDecoded: jwtResponseInterface) {
    return this.userService.updateLocation();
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
    this.userService.deleteAccount(jwtDecoded.user_id);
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
      getYapsDto.user_id || jwtDecoded.user_id,
      jwtDecoded.is_new_user,
    );
  }
}
