import { Test, TestingModule } from '@nestjs/testing';
import { FeedNotifsService } from './feed_notifs.service';

describe('FeedNotifsService', () => {
  let service: FeedNotifsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [FeedNotifsService],
    }).compile();

    service = module.get<FeedNotifsService>(FeedNotifsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
