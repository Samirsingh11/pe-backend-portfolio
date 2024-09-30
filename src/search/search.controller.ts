import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  Request,
} from '@nestjs/common';
import { SearchService } from './search.service';
import {
  CreateSearchDto,
  NumberSearchDto,
  SearchInstitutionDto,
} from './dto/create-search.dto';
import { UpdateSearchDto } from './dto/update-search.dto';
import { jwtResponseInterface } from '../auth/interfaces/jwt_response_interface';
import { JwtProcessed } from '../auth/decorators/jwt_response_decorator/jwt_response_decorator';
import { SkipAuth } from '../auth/decorators/skip_auth/skip_auth.decorator';
import { GetHeaderCustom } from '../auth/decorators/get_headers/get_header.decorator';
import { FeatureVersionsCheckEnum } from '../auth/decorators/version_check/enum/versions.enum';
import { HeadersKeyEnum } from '../auth/enums/auth.enum';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post('users')
  async searchUser(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body('query') query: string,
    @Body('from_send_yap_screen') from_send_yap_screen: boolean,
    @Request() req,
  ) {
    return this.searchService.userSearch(
      jwtDecoded,
      query,
      undefined,
      undefined,
      undefined,
      req,
    );
  }

  @Post('p_data')
  async numbers(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() numberSearchDto: NumberSearchDto,
  ) {
    return this.searchService.numberSearch(
      jwtDecoded.user_id,
      numberSearchDto.numbers,
    );
  }

  @Post('users/pagination')
  async searchUserPagination(
    @JwtProcessed() jwtDecoded: jwtResponseInterface,
    @Body() createSearchDto: CreateSearchDto,
  ) {
    return this.searchService.userSearch(
      jwtDecoded,
      createSearchDto.query,
      createSearchDto.seq_key,
      createSearchDto.pagination_key,
    );
  }

  @SkipAuth()
  @Post('insti')
  async searchInstitution(
    @Body() searchInstitutionDto: SearchInstitutionDto,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID)
    device_id: string,
  ) {
    let data = await this.searchService.searchInstitution(
      searchInstitutionDto,
      device_id,
    );
    return data;
  }
}
