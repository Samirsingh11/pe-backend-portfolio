import { Test, TestingModule } from '@nestjs/testing';
import { SlackHelperService } from './slack_helper.service';

describe('SlackHelperService', () => {
  let service: SlackHelperService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [SlackHelperService],
    }).compile();

    service = module.get<SlackHelperService>(SlackHelperService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
