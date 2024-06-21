import { Test, TestingModule } from '@nestjs/testing';
import { PhaseOfLifeService } from './phase_of_life.service';

describe('PhaseOfLifeService', () => {
  let service: PhaseOfLifeService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PhaseOfLifeService],
    }).compile();

    service = module.get<PhaseOfLifeService>(PhaseOfLifeService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
