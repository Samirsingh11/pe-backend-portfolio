import { Test, TestingModule } from '@nestjs/testing';
import { ContactBookDataService } from './contact_book_data.service';

describe('ContactBookDataService', () => {
  let service: ContactBookDataService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [ContactBookDataService],
    }).compile();

    service = module.get<ContactBookDataService>(ContactBookDataService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
