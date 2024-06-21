import { Controller } from '@nestjs/common';
import { CacheHelperService } from './cache_helper.service';

@Controller('cache-helper')
export class CacheHelperController {
  constructor(private readonly cacheHelperService: CacheHelperService) {}
}
