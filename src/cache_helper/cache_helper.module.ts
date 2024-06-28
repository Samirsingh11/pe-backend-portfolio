import { Module, forwardRef } from '@nestjs/common';
import { CacheHelperService } from './cache_helper.service';
import { CacheHelperController } from './cache_helper.controller';

@Module({
  controllers: [CacheHelperController],
  providers: [CacheHelperService],
  exports: [CacheHelperService],
})
export class CacheHelperModule {}
