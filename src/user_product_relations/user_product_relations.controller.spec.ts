import { Test, TestingModule } from '@nestjs/testing';
import { UserProductRelationsController } from './user_product_relations.controller';
import { UserProductRelationsService } from './user_product_relations.service';

describe('UserProductRelationsController', () => {
  let controller: UserProductRelationsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UserProductRelationsController],
      providers: [UserProductRelationsService],
    }).compile();

    controller = module.get<UserProductRelationsController>(UserProductRelationsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
