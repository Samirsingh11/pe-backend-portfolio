import { Test, TestingModule } from '@nestjs/testing';
import { UserProductRelationsService } from './user_product_relations.service';

describe('UserProductRelationsService', () => {
  let service: UserProductRelationsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UserProductRelationsService],
    }).compile();

    service = module.get<UserProductRelationsService>(
      UserProductRelationsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
