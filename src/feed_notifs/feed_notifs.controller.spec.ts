import { Test, TestingModule } from '@nestjs/testing';
import { FeedNotifsController } from './feed_notifs.controller';
import { FeedNotifsService } from './feed_notifs.service';

describe('FeedNotifsController', () => {
  let controller: FeedNotifsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FeedNotifsController],
      providers: [FeedNotifsService],
    }).compile();

    controller = module.get<FeedNotifsController>(FeedNotifsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
