import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';
import { RelationsService } from './relations.service';
import {
  GetBlockedUsers,
  GetFriendUserDto,
  RelationHandlerDto,
  SendBuchRequest,
} from './dto/create-relation.dto';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { GetHeaderCustom } from '../auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';

@Controller('relations')
export class RelationsController {
  constructor(private readonly relationsService: RelationsService) {}

  @Post()
  async relationHandler(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() relationHandlerDto: RelationHandlerDto,
    @GetHeaderCustom(HeadersKeyEnum.st) req_time: string,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) DEVICEID: string,
  ) {
    return this.relationsService.relationHandler(
      jwtDecoded.user_id,
      relationHandlerDto.friend_id,
      relationHandlerDto.action,
      undefined,
      req_time,
      undefined,
      DEVICEID,
    );
  }

  @Post('add_friends')
  async onBoardingFriends(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() sendBuchRequest: SendBuchRequest,
  ) {
    this.relationsService.sendBucnhRequest(
      jwtDecoded.user_id,
      sendBuchRequest.ids,
    );
  }

  @Post('user')
  async getFriend(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() getFriendUserDto: GetFriendUserDto,
  ) {
    return this.relationsService.getFriend(
      jwtDecoded.user_id,
      getFriendUserDto.friend_id,
    );
  }

  @Post('blocked')
  async getBlockedUsers(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() GetBlockedUsers: GetBlockedUsers,
  ) {
    return this.relationsService.blockedUsers(
      jwtDecoded.user_id,
      GetBlockedUsers.pagination_key,
    );
  }
}
