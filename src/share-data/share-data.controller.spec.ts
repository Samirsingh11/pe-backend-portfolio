import { Test, TestingModule } from '@nestjs/testing';
import { ShareDataController } from './share-data.controller';
import { ShareDataService } from './share-data.service';

describe('ShareDataController', () => {
  let controller: ShareDataController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ShareDataController],
      providers: [ShareDataService],
    }).compile();

    controller = module.get<ShareDataController>(ShareDataController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
