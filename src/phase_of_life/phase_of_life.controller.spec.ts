import { Test, TestingModule } from '@nestjs/testing';
import { PhaseOfLifeController } from './phase_of_life.controller';
import { PhaseOfLifeService } from './phase_of_life.service';

describe('PhaseOfLifeController', () => {
  let controller: PhaseOfLifeController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PhaseOfLifeController],
      providers: [PhaseOfLifeService],
    }).compile();

    controller = module.get<PhaseOfLifeController>(PhaseOfLifeController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
