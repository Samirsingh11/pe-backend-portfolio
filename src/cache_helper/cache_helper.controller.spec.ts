import { Test, TestingModule } from '@nestjs/testing';
import { CacheHelperController } from './cache_helper.controller';
import { CacheHelperService } from './cache_helper.service';

describe('CacheHelperController', () => {
  let controller: CacheHelperController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CacheHelperController],
      providers: [CacheHelperService],
    }).compile();

    controller = module.get<CacheHelperController>(CacheHelperController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
