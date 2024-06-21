import { Test, TestingModule } from '@nestjs/testing';
import { VerificaitonController } from './verificaiton.controller';
import { VerificaitonService } from './verificaiton.service';

describe('VerificaitonController', () => {
  let controller: VerificaitonController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VerificaitonController],
      providers: [VerificaitonService],
    }).compile();

    controller = module.get<VerificaitonController>(VerificaitonController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
