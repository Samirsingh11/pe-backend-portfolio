import { Test, TestingModule } from '@nestjs/testing';
import { LinksDataService } from './links_data.service';

describe('LinksDataService', () => {
  let service: LinksDataService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [LinksDataService],
    }).compile();

    service = module.get<LinksDataService>(LinksDataService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
