import { Test, TestingModule } from '@nestjs/testing';
import { TransactionPlansController } from './transaction_plans.controller';
import { TransactionPlansService } from './transaction_plans.service';

describe('TransactionPlansController', () => {
  let controller: TransactionPlansController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TransactionPlansController],
      providers: [TransactionPlansService],
    }).compile();

    controller = module.get<TransactionPlansController>(TransactionPlansController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
