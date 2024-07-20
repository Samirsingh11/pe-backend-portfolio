import { Test, TestingModule } from '@nestjs/testing';
import { TransactionPlansService } from './transaction_plans.service';

describe('TransactionPlansService', () => {
  let service: TransactionPlansService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TransactionPlansService],
    }).compile();

    service = module.get<TransactionPlansService>(TransactionPlansService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
