import { Test, TestingModule } from '@nestjs/testing';
import { ContactBookController } from './contact_book.controller';
import { ContactBookService } from './contact_book.service';

describe('ContactBookController', () => {
  let controller: ContactBookController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContactBookController],
      providers: [ContactBookService],
    }).compile();

    controller = module.get<ContactBookController>(ContactBookController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
