import { Test, TestingModule } from '@nestjs/testing';
import { FcmHandlerController } from './fcm-handler.controller';
import { FcmHandlerService } from './fcm-handler.service';

describe('FcmHandlerController', () => {
  let controller: FcmHandlerController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FcmHandlerController],
      providers: [FcmHandlerService],
    }).compile();

    controller = module.get<FcmHandlerController>(FcmHandlerController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
