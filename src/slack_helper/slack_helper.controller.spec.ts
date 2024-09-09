import { Test, TestingModule } from '@nestjs/testing';
import { SlackHelperController } from './slack_helper.controller';
import { SlackHelperService } from './slack_helper.service';

describe('SlackHelperController', () => {
  let controller: SlackHelperController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SlackHelperController],
      providers: [SlackHelperService],
    }).compile();

    controller = module.get<SlackHelperController>(SlackHelperController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
