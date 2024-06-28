import { Module, forwardRef } from '@nestjs/common';
import { VerificaitonService } from './verificaiton.service';
import { VerificaitonController } from './verificaiton.controller';
import { CacheHelperService } from '../cache_helper/cache_helper.service';
import { CacheHelperModule } from '../cache_helper/cache_helper.module';
import { UserModule } from '../user/user.module';

@Module({
  imports: [forwardRef(() => CacheHelperModule), forwardRef(() => UserModule)],
  controllers: [VerificaitonController],
  providers: [VerificaitonService],
  exports: [VerificaitonService],
})
export class VerificaitonModule {}
