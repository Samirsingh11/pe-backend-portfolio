import { Test, TestingModule } from '@nestjs/testing';
import { FcmHandlerService } from './fcm-handler.service';

describe('FcmHandlerService', () => {
  let service: FcmHandlerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FcmHandlerService],
    }).compile();

    service = module.get<FcmHandlerService>(FcmHandlerService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
