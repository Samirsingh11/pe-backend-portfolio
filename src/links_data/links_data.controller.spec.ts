import { Test, TestingModule } from '@nestjs/testing';
import { LinksDataController } from './links_data.controller';
import { LinksDataService } from './links_data.service';

describe('LinksDataController', () => {
  let controller: LinksDataController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LinksDataController],
      providers: [LinksDataService],
    }).compile();

    controller = module.get<LinksDataController>(LinksDataController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
