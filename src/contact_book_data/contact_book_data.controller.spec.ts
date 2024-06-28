import { Test, TestingModule } from '@nestjs/testing';
import { ContactBookDataController } from './contact_book_data.controller';
import { ContactBookDataService } from './contact_book_data.service';

describe('ContactBookDataController', () => {
  let controller: ContactBookDataController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContactBookDataController],
      providers: [ContactBookDataService],
    }).compile();

    controller = module.get<ContactBookDataController>(ContactBookDataController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
