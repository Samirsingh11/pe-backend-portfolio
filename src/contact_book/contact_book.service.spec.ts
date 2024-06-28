import { Test, TestingModule } from '@nestjs/testing';
import { ContactBookService } from './contact_book.service';

describe('ContactBookService', () => {
  let service: ContactBookService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ContactBookService],
    }).compile();

    service = module.get<ContactBookService>(ContactBookService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
