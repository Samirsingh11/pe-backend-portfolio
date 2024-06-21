import { Test, TestingModule } from '@nestjs/testing';
import { CacheHelperService } from './cache_helper.service';

describe('CacheHelperService', () => {
  let service: CacheHelperService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [CacheHelperService],
    }).compile();

    service = module.get<CacheHelperService>(CacheHelperService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
