import { Test, TestingModule } from '@nestjs/testing';
import { ImgHelperService } from './img_helper.service';

describe('ImgHelperService', () => {
  let service: ImgHelperService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ImgHelperService],
    }).compile();

    service = module.get<ImgHelperService>(ImgHelperService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
