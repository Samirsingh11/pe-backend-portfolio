import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Request,
  Req,
} from '@nestjs/common';
import { KeyVaultService } from './key_vault.service';
import { CreateKeyVaultDto } from './dto/create-key_vault.dto';
import { UpdateKeyVaultDto } from './dto/update-key_vault.dto';
import { GetHeaderCustom } from '../../auth/decorators/get_headers/get_header.decorator';
import { HeadersKeyEnum } from '../../auth/enums/auth.enum';
import { TokenInfo } from '../../auth/interfaces/token_info.interface';
import { CustomJwtStrategyVerifier } from '../customJwtVerify.util';
import { SkipAuth } from '../../auth/decorators/skip_auth/skip_auth.decorator';

@Controller('rs')
export class KeyVaultController {
  constructor(private readonly keyVaultService: KeyVaultService) {}

  @SkipAuth()
  @Get()
  async create(
    @Request() req,
    @GetHeaderCustom(HeadersKeyEnum.DEVICEID) deviceId: string,
    @Req() reqRes,
  ) {
    const time = new Date();

    const token = req.get('authorization')?.replace('Bearer', '').trim();
    let user_id;
    try {
      const tokenInfo: TokenInfo = CustomJwtStrategyVerifier(token);
      user_id = tokenInfo.user_id;
    } catch (e) {}

    console.log('data');

    const data = await this.keyVaultService.getRS(user_id, deviceId, time);
    reqRes.res.setHeader('ct', new Date(data.time).getTime());

    return data.key;
  }
}
