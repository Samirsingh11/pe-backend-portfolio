import { Test, TestingModule } from '@nestjs/testing';
import { VerificaitonService } from './verificaiton.service';

describe('VerificaitonService', () => {
  let service: VerificaitonService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [VerificaitonService],
    }).compile();

    service = module.get<VerificaitonService>(VerificaitonService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
