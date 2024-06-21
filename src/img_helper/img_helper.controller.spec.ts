import { Test, TestingModule } from '@nestjs/testing';
import { ImgHelperController } from './img_helper.controller';
import { ImgHelperService } from './img_helper.service';

describe('ImgHelperController', () => {
  let controller: ImgHelperController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImgHelperController],
      providers: [ImgHelperService],
    }).compile();

    controller = module.get<ImgHelperController>(ImgHelperController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
